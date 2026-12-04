# System map

How the pieces fit (D-110–D-116). Detail lives in the linked documents; this page is the overview every
agent should hold in their head.

```
 Customer app                Customer web / PWA      Website widget       Workspace web        Console web
 Flutter (iOS, Android)      apps/customer           (iframe, guests)     apps/workspace       apps/console
 apps/mobile                 Next.js 16 on Vercel    apps/customer        Next.js 16           Next.js 16 (+ Cloudflare Access)
        │                          │                       │                    │                    │
        ├──── Supabase Auth ───────┴───────────────────────┴────────────────────┴────────────────────┤  sign-in, MFA, refresh
        ├──── Supabase Realtime (private channels, RLS on realtime.messages) ────────────────────────┤  live updates (ids only)
        ├──── Supabase Storage (signed URLs issued by the API) ──────────────────────────────────────┤  file bytes
        │                                                                                             │
        └──────────────────── HTTPS  api.veryheard.com/v1  (bearer = Supabase access token) ──────────┘
                                             │
                          Django 6.1 + DRF on Vercel Functions (cdg1)  — apps/api
                          auth (JWKS) · throttles · Turnstile · idempotency · serializers
                          AI gateway · Stripe · Google Maps · email · push · SMS/voice · WhatsApp senders
                          /internal/jobs/* consumers (signed calls from pg_cron, Vercel Cron)
                                             │ Supavisor (transaction mode), role veryheard_api
                                             │ per request: SET LOCAL ROLE authenticated + JWT claims
                                             ▼
   Supabase Postgres 17 (eu-west-3) ─ schema app: tables + RLS, views, command functions (all writes)
                                     ─ schema private: helpers, inboxes, job state, rate limits, idempotency
                                     ─ pg_cron: escalations, timers, auto-close, retention, rollups, job pings
                                     ─ Queues (pgmq): domain events → notify, outbound, ai, embed, webhooks, exports
                                     ─ pgvector: embeddings per layer (D-122, D-133)
                                     ─ Vault: per-company channel credentials
   Supabase Edge Functions (Deno) ── auth-send-email (Auth hook) · webhook-ingest (Stripe, Meta, email, voice, SMS)

 External: AI providers (≥ 2 per capability) · Stripe · Google Maps Platform · Brevo (email, D-183) · FCM/APNs/Web Push
           · SMS and voice providers (market-gated, D-127) · Meta WhatsApp Cloud API · Sentry (US, D-182)
 Edge:     Cloudflare DNS (DNS-only for Vercel hosts), DNSSEC, Turnstile, Access (console), R2 backups
           Vercel Firewall (WAF, rate limits, bot protection) on every Vercel host
```

## Main flows

| Flow | Path |
|---|---|
| Sign in | Client → Supabase Auth (Apple, Google, email code; Turnstile token) → access + refresh tokens → `GET /v1/me` (profile, memberships, permissions, app config) |
| Read | Client → `GET /v1/...` → Django verifies JWT → transaction as `authenticated` with claims → RLS-filtered views → JSON |
| Write | Client → `POST /v1/...` (`Idempotency-Key`) → Django validates → `select app.<command>(...)` in the same transaction → command checks permission, changes rows, writes `case_events` / `domain_events` → trigger enqueues to pgmq and broadcasts ids → response |
| Live update | Trigger → `realtime.send()` on a private topic → subscribed clients refetch through the API (payloads carry ids and small fields only) |
| File upload | `POST /v1/uploads` → command reserves `attachments` row → Django signs an upload URL (5 min) → client uploads bytes to Storage → `POST /v1/uploads/{id}/confirm` → scan job → attachment usable |
| AI turn | `POST /v1/ai/sessions/{id}/turns` (SSE stream) → gateway (redact, budget, route, failover) → tools are read-only API services → reply and cards stored as messages → stream closes; other devices get Realtime events |
| Inbound webhook | Provider → `webhook-ingest` edge function (verify signature) → `private.provider_inbox` (unique provider event id) → pgmq → Django consumer → command |
| Timers | `pg_cron` every minute → `private.run_escalations(now())` etc. (pure SQL, idempotent) |
| Outbound work | Domain event → pgmq queue → `pg_cron` + `pg_net` signs a call to `POST /internal/jobs/<queue>` → Django drains a batch with retries → provider → status recorded |

## Where logic lives

| Kind of logic | Place | Never in |
|---|---|---|
| Who may read a row | RLS policies using `private` helpers | Django views, React, Flutter |
| Every business write and its invariants | SQL command functions in `app` (one transaction, events in the same transaction) | Django ORM writes, clients |
| Request authentication, throttling, idempotency, Turnstile, API shape | Django middleware, DRF authentication / permission / throttle classes, serializers | SQL, clients |
| Early permission checks for good error messages | DRF permission classes calling `private.can_act` | (the database check is still authoritative) |
| Calls to third parties (AI, Stripe, Maps, email, push, SMS, voice, WhatsApp) | Django `integrations/` and `ai/`, from request handlers or job consumers | Clients (except Stripe.js / Maps JS / Turnstile widgets), SQL |
| Timers, SLA, escalation, auto-close, retention | `pg_cron` + `private` SQL functions with injectable `p_now` | Python loops, edge functions |
| Signature checks for inbound webhooks | `webhook-ingest` edge function | — |
| Formatting money, dates, phones, case numbers | `packages/core/format` (web), `apps/mobile/lib/core/format` (Flutter); rules in `docs/design/foundations/copy-and-formats.md` | Ad hoc in components |

## Related

`api-boundary.md` · `database-ownership.md` · `tenancy-and-permissions.md` · `events-and-jobs.md` ·
`security-architecture.md` · `ai-platform.md` · `chat-architecture.md` · `integrations.md` ·
`environments-and-config.md` · `stack-and-versions.md` · `repository-layout.md` · `observability.md`
