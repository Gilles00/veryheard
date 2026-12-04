# Data: platform internals (`private`)

System tables no client and no customer-facing code ever reads. Created in M0–M1 unless noted.

| Table | Columns | Used by | Retention |
|---|---|---|---|
| `private.idempotency_keys` | `key uuid`, `actor_id`, `route`, `request_hash`, `status_code`, `response jsonb`, `created_at`; PK `(actor_id, route, key)` | API idempotency (D-115) | 24 hours |
| `private.rate_limit_buckets` | `key text` (scope + subject), `tokens numeric`, `updated_at` | `private.rate_limit_hit(key, limit, window)` (D-131) | Swept hourly when full |
| `private.request_nonces` | `nonce text` PK, `seen_at` | `/internal/*` signature replay check | 10 minutes |
| `private.provider_inbox` | `provider`, `provider_event_id`, `org_id?`, `payload jsonb`, `received_at`, `processed_at?`, `attempts`, `error?`; unique `(provider, provider_event_id)` | `webhook-ingest`, `jobs.inbox` | 30 days after processing (payload nulled after 7 days) |
| `private.event_routes` | `event_type`, `queue`, `is_active` | Outbox trigger → pgmq | Config |
| `private.dead_letters` | `queue`, `message_id`, `event_id?`, `attempts`, `last_error` (no personal data), `dead_at`, `retried_at?` | Consumers, console S07 | 90 days |
| `private.provider_health` | `provider`, `state route_state`, `failures`, `opened_at` | Outbound circuit breakers | Live |
| `private.ai_route_health` | see `ai-and-vectors.md` | AI gateway | Live |
| `private.outbound_jobs` | defined in `channels.md` | `jobs.outbound` | 90 days |
| `private.cron_runs` | `job`, `started_at`, `finished_at`, `result jsonb` | Job observability (in addition to `cron.job_run_details`) | 30 days |

All are RLS-enabled with no policies (deny all) and accessed only through `security definer` functions executed by
`service_worker` or by the API's request pipeline functions (`private.idempotency_*`, `private.rate_limit_hit`).
