# Data: platform internals (`private`)

System tables no client and no customer-facing code ever reads. Created in M0–M1 unless noted.

| Table | Columns | Used by | Retention |
|---|---|---|---|
| `private.idempotency_keys` | `actor_id uuid` (from `private.uid()`), `route text` (method and the path as requested, path parameters included, 1–200 characters), `key uuid`, `request_hash text` (SHA-256 hex of the request), `status_code smallint` (2xx only), `response jsonb`, `created_at`; PK `(actor_id, route, key)`; index `created_at` | API idempotency (D-115, D-199) | 24 hours |
| `private.rate_limit_buckets` | `key text` (`<scope>:<subject>`, below), `hit_limit int` (1–1000), `window_seconds int` (1–604800); PK `(key, hit_limit, window_seconds)`; `hits timestamptz[]` (times of the allowed requests still inside the window, oldest first; at most `hit_limit`), `expires_at` (when the newest counted request leaves the window); index `expires_at` | `private.rate_limit_hit` (D-131, D-199) | Swept hourly once expired |
| `private.request_nonces` | `nonce text` PK (16–256 characters), `seen_at`; index `seen_at` | `/internal/*` replay check (`private.nonce_seen`, D-199) | 15 minutes |
| `private.provider_inbox` | `id uuid` PK (`gen_random_uuid()`), `provider text` (the route: `stripe`, `meta`, `email`, `voice`, `sms`), `provider_event_id text` (1–255 printable ASCII characters, no spaces; the provider's own event id: Stripe's event `id`; for Meta, whose payloads carry none, the SHA-256 hex of the raw body; for Brevo, message id and event), `org_id uuid?` (set by `jobs.inbox` once it knows the organisation; no foreign key until `app.organizations` exists), `payload jsonb?` (the verified body, a JSON object; null once retention clears it), `received_at timestamptz` (`now()`), `processed_at timestamptz?`, `attempts int` (≥ 0, default 0), `error text?` (at most 500 characters, no personal data); unique `(provider, provider_event_id)` (M0.8) | `webhook-ingest` through `private.ingest_provider_event`, `jobs.inbox` | 30 days after processing (payload nulled after 7 days); the sweep comes with `jobs.inbox` |
| `private.event_routes` | `event_type`, `queue`, `is_active` | Outbox trigger → pgmq | Config |
| `private.dead_letters` | `queue`, `message_id`, `event_id?`, `attempts`, `last_error` (no personal data), `dead_at`, `retried_at?` | Consumers, console S07 | 90 days |
| `private.provider_health` | `provider`, `state route_state`, `failures`, `opened_at` | Outbound circuit breakers | Live |
| `private.ai_route_health` | see `ai-and-vectors.md` | AI gateway | Live |
| `private.outbound_jobs` | defined in `channels.md` | `jobs.outbound` | 90 days |
| `private.cron_runs` | `id uuid` PK, `job text`, `started_at`, `finished_at?`, `result jsonb?`; index `(job, started_at)` | Job observability (in addition to `cron.job_run_details`) | 30 days |

All are RLS-enabled and forced with no policies (deny all), and no role holds a privilege on them. They are reached
only through `security definer` functions: system functions executed by `service_worker` or `pg_cron`,
`private.ingest_provider_event` executed by `veryheard_ingest` (D-231), and the API's request pipeline functions (`private.rate_limit_hit`, `private.idempotency_*`; `docs/contracts/data/functions.md` ›
Request pipeline functions).

## Request pipeline (M0.3, D-199)

- **Rate-limit keys** are `<scope>:<subject>`. The scope is the throttle scope of
  `docs/features/trust-and-safety/README.md` (`a-z`, `0-9`, `_`). The subject is a user, organisation, invitation or
  claim id; an email, IP, IP prefix or device id goes in only as an HMAC-SHA256 hex that Django makes with a server
  secret, never as the raw value. Subjects use `A-Za-z0-9_.:-`; a key is at most 200 characters, and anything else
  (an `@`, a space) is refused.
- **Limits are exact** (D-199): at most `p_limit` allowed requests in any period of `p_window_seconds`, counted per
  key; refused requests do not count. The limiter records each allowed request's time, so a burst cannot be followed
  by more requests as time passes, as a token bucket would allow. Each limit gets its own scope; even so, a count is
  kept per key, limit and window, so a second limit used on the same key can never shorten or reset the first, and a
  changed limit (S13) starts a new count when it takes effect.
- **Idempotency** keys are per caller and per `route`, which is the method and the concrete path
  (`POST /v1/orgs/<org_id>/cases`), so the same key under another organisation is a new key. It runs inside the
  request's one transaction (`docs/architecture/api-boundary.md` §2 steps 6–7): a
  failed request stores nothing, so its retry runs again; a duplicate in flight waits for the first and then gets its
  response. Only 2xx responses are stored. A key older than 24 hours counts as new even before the sweep removes it.
- **Nonces** are kept 15 minutes: a signature is accepted for 5 minutes either side of its timestamp, so a request can
  stay valid up to 10 minutes after its first use.
- **Retention** is enforced by `private.cleanup_ephemeral(p_now)`, which `pg_cron` runs hourly (job
  `cleanup_ephemeral`, `17 * * * *`) and which records each run in `private.cron_runs`.

## Provider ingest (M0.8, D-231)

- `webhook-ingest` connects as the login role `veryheard_ingest`, which belongs to no role and holds only `usage` on
  `private` and `execute` on `private.ingest_provider_event` (`functions.md` › Provider ingest); its statements time
  out after 2 seconds.
- **Queue `inbox`** (pgmq) is created with the table. Each message is `{"inbox_id": "<uuid>", "provider": "<route>"}`:
  ids only, never the payload, which `jobs.inbox` reads from the row. No role but the function's owner reaches the
  queue's tables until `jobs.inbox` is built and `service_worker` is granted what it needs.
- **Replays**: a provider's retry carries the same event id, so the unique `(provider, provider_event_id)` drops it
  and nothing is queued again.
