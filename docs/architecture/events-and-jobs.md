# Events and jobs

Webhooks, queues, retries and scheduled work (D-021 amended by D-116). Event names and payloads are the
contract in `docs/contracts/events/README.md`.

## 1. The outbox

1. A command writes its rows and, in the same transaction, `private.emit_event(org_id, type, version,
   aggregate, aggregate_id, payload)` inserts into `app.domain_events` (append-only).
2. A trigger on `domain_events` sends the event id to every queue subscribed to that type (routing table
   `private.event_routes`) with `pgmq.send`, and calls `realtime.send()` for the topics in
   `docs/contracts/realtime/README.md`.
3. Nothing calls a third party inside a command. If the transaction rolls back, no event and no message
   exist.

## 2. Queues (pgmq) and their consumers

| Queue | Fed by | Consumer (`POST /internal/jobs/<queue>`) | Does |
|---|---|---|---|
| `notify` | message, case, task, escalation, claim events | `jobs.notify` | Builds in-app notifications, push (FCM, Web Push) and email per preferences, quiet hours and mutes; payload privacy rules |
| `outbound` | `message.sent` on external channels | `jobs.outbound` | Sends through WhatsApp / email with the provider idempotency key; records delivery state |
| `inbox` | `webhook-ingest` | `jobs.inbox` | Parses provider events (Meta, email, voice, SMS STOP, Stripe) and calls the matching system command |
| `ai` | intake follow-ups, companion refresh, case summaries, setup proposals expiry, company agent (`message.received` on organisations with the agent on, D-146–D-149), knowledge imports | `jobs.ai` | Non-interactive AI work through the gateway; the company agent turn is `docs/architecture/ai-platform.md` §5a |
| `embed` | inserts/updates of embeddable rows | `jobs.embed` | Chunks, redacts and embeds with the active model version (D-133); writes vector rows with the source's layer |
| `scan` | `attachment.uploaded` | `jobs.scan` | Malware scan (Q-012), magic-byte type check, image re-encode without metadata, marks `scan_status` |
| `outreach` | `claim.outreach_requested`, schedules | `jobs.outreach` | Emails, and calls / SMS only where the market allows (D-127), within caps and hours |
| `billing` | Stripe events from `inbox`, seat changes | `jobs.billing` | Syncs subscriptions, seats and usage to Stripe and back |
| `webhooks_out` | Phase 2 company webhooks | `jobs.webhooks_out` | Signed deliveries with retries |
| `exports`, `deletions` | data-rights requests | `jobs.exports`, `jobs.deletions` | Build ZIPs in the `exports` bucket; run deletion pipelines with receipts |
| `security` | `security.recovery_completed` (M1.9); `pg_cron` pings for due Auth intents | `jobs.security` | Reconciles pending Auth intents with Auth's actual state (D-185), and deletes the person's two-step factors through the Auth admin API after a sole owner's 24-hour recovery completes (D-173, D-181 DEFAULT); idempotent per event |

Consumer rules:

- Read with a visibility timeout (`pgmq.read(queue, vt => 60, qty => N)`), process, then `pgmq.delete`.
- **Idempotent per message**: every side effect uses a key derived from the event id (provider idempotency
  keys, `unique` constraints on result rows).
- Retries with exponential back-off (attempt count in the message); after 8 attempts **DEFAULT** move to the
  queue's dead-letter table `private.dead_letters` with the last error (no personal data in the error);
  console S07 shows and retries them.
- Each consumer run stops at 60 seconds of work or N messages and returns a summary; the next tick
  continues.

## 3. Triggers for consumers

- `pg_cron` every minute (every 10 seconds for `notify` and `inbox` **DEFAULT**) runs
  `private.ping_consumer(queue)`, which signs and sends `POST /internal/jobs/<queue>` with `pg_net` when the
  queue is not empty. The HMAC secret is in Vault.
- Vercel Cron calls each consumer every 5 minutes as a safety net (`CRON_SECRET`).
- Interactive paths never wait on a queue; they return after the command commits.

## 4. Scheduled SQL jobs (`pg_cron`)

| Job | Function | Frequency |
|---|---|---|
| Escalations | `private.run_escalations(now())` | every minute |
| SLA timer states (at risk, breached) | `private.recompute_due_timers(now())` | every minute |
| Auto-close resolved cases, close reopen windows | `private.auto_close_cases(now())` | every 15 minutes |
| Grant, support-access and claim expiry (status only; checks use time anyway; invitations store no expired status) | `private.expire_grants(now())` | every minute |
| Sole owners' recoveries that reached their 24 hours (D-173) | `private.complete_eligible_recoveries(now())` | every minute |
| Auth intents still pending after 2 minutes (D-185) | `private.due_auth_admin_intents(now())` → `jobs.security` | every minute |
| Pending-company follow-ups (14 and 60 days) | `private.pending_company_followups(now())` | daily |
| Retention and deletion sweeps | `private.run_retention(now())` (rows) + `deletions` queue (files, processors) | daily |
| Company AI agent timers: overdue AI reviews, unclaimed hand-offs (supervisor alert), WhatsApp window closing on a waiting draft (D-147–D-149) | `private.run_ai_agent_timers(now())` | every minute |
| Knowledge source re-checks | `private.queue_kb_source_checks(now())` → `ai` queue | daily |
| Metric rollups | `private.refresh_rollups(now())` | every 15 minutes and nightly |
| Idempotency keys, nonces, rate-limit buckets cleanup | `private.cleanup_ephemeral(now())` | hourly |
| Audit hash-chain check | `private.verify_platform_audit_chain()` | nightly |
| Audit anchor: newest platform audit hash to R2 with object lock (D-167) | `jobs.audit_anchor` via `ping_consumer` | nightly |

Every job function takes `p_now` (tests pass a fixed time) and is idempotent (running twice changes nothing).

## 5. Inbound webhooks

`webhook-ingest` (Supabase edge function) has one route per provider: `/stripe`, `/meta`, `/email`,
`/voice`, `/sms`. For each request: verify the provider's signature (Stripe `Stripe-Signature`, Meta
`X-Hub-Signature-256`, provider HMACs) on the raw body; Brevo (`/email`) signs nothing, so that route checks the
webhook's bearer token in constant time and Brevo's IP ranges instead (D-183) → call `private.ingest_provider_event(provider,
provider_event_id, payload)` which inserts into `private.provider_inbox` (unique `(provider,
provider_event_id)`, so retries are ignored) and enqueues to `inbox` → respond `200` in under a second.
Invalid signatures → `401`, nothing stored, a rate-limited security log line.

## 6. Outbound to providers

- Every outbound call has a timeout, retries with jitter for retryable errors only, a provider idempotency
  key and a circuit breaker per provider (`private.provider_health`).
- Delivery states are recorded exactly as providers report them (`queued`, `sent`, `delivered`, `read`,
  `failed`, `unknown`); never invented.
- WhatsApp's customer-service window and templates are enforced by the command before anything is queued
  (`docs/features/channels/README.md`).

## 7. Observability

Each job run logs queue, batch size, successes, retries, dead letters and duration (no payloads). Alerts:
queue age over 5 minutes, dead letters > 0 in 15 minutes, consumer error rate over 5 %
(`docs/architecture/observability.md`).
