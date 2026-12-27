# Internal HTTP endpoints

Not part of the public OpenAPI contract and never called by clients. Implemented in `apps/api/veryheard/jobs/`.

| Endpoint | Called by | Auth | Body | Response |
|---|---|---|---|---|
| `POST /internal/jobs/{queue}` | `pg_cron` + `pg_net` (`private.ping_consumer`) | `X-VH-Signature: t=<unix>,v1=<hex hmac>` over `t + "." + nonce + "." + raw body` with `INTERNAL_JOBS_HMAC_SECRET`, where `nonce` is the `X-VH-Nonce` header (16–256 characters, unique for 15 minutes, checked with `private.nonce_seen` after the signature, D-199); clock skew ≤ 300 s | `{ "max_messages": 50 }` (1 to 100; optional, default 50) | `200 { "processed": n, "retried": n, "dead_lettered": n, "remaining": n }`; `401 NOT_AUTHENTICATED` for a missing, malformed, wrong, expired or replayed signature; `404 NOT_FOUND` for an unknown queue (only after a valid signature); `422 VALIDATION_FAILED` for a bad body. M0.4 drains nothing (no queue exists yet): all four counts are 0 |
| `GET /internal/jobs/{queue}` | Vercel Cron (safety net) | `Authorization: Bearer $CRON_SECRET` | — | Same as above |
| `GET /v1/health` | Uptime checks | none | — | `200 { "status": "ok", "db": "ok", "queues": "ok", "jwks": "ok", "version": "<git sha>" }`; `503` if a dependency fails (public, no detail beyond component names) |

Queues: `notify`, `outbound`, `inbox`, `ai`, `embed`, `scan`, `outreach`, `billing`, `webhooks_out`, `exports`,
`deletions`, `security` (M1.9) (`docs/architecture/events-and-jobs.md` §2).

Rules: idempotent per message; at most 60 seconds of work per call; no personal data in responses or logs;
signature secret rotated with a dual-key window (`docs/delivery/runbooks/secrets-and-rotation.md`): the API accepts
`INTERNAL_JOBS_HMAC_SECRET` and, while set, `INTERNAL_JOBS_HMAC_SECRET_PREVIOUS`. Errors are `application/problem+json`
as on `/v1`.

## Edge functions (Supabase)

| Function | Route | Auth | Effect |
|---|---|---|---|
| `auth-send-email` | Supabase Auth Send Email Hook | Hook signature (`SEND_EMAIL_HOOK_SECRET`, Standard Webhooks) | Sends the branded, localised email through Brevo's transactional API (D-183) |
| `webhook-ingest` | `/stripe`, `/meta`, `/email`, `/voice`, `/sms` | Each provider's signature on the raw body; `/email` (Brevo, unsigned): the webhook's bearer token `BREVO_WEBHOOK_TOKEN` and Brevo's IP ranges (D-183) | `private.ingest_provider_event(...)` → `inbox` queue; `200` within 1 s |

### `webhook-ingest` responses (M0.8)

Deployed with `verify_jwt = false` (providers send no Supabase JWT); each route checks its own provider. Only `POST`
on a known route reaches a check. The status is the whole answer: errors have an empty body, so nothing about the
check or the payload is echoed back.

| Status | When |
|---|---|
| `200 {"received": true}` | The event was stored and queued, or it is a replay (same provider and event id); the two are not told apart |
| `400` | The signature is valid but the body is not a JSON object, carries no usable event id, or `private.ingest_provider_event` refuses it (`VALIDATION_FAILED`) |
| `401` | Missing or malformed signature header, wrong signature, a Stripe timestamp more than 300 s from now; on `/email`, a missing or wrong bearer token, or a caller address that is missing or outside Brevo's ranges. Nothing is stored; one log line per route and reason at most once a minute, with a count of the others |
| `404` | Unknown route |
| `405` | A method other than `POST` (with `Allow: POST`) |
| `413` | A body over 1 MB (1,048,576 bytes), by `Content-Length` or while reading |
| `501` | `/voice` and `/sms` (no provider yet); `/email` after its checks pass, until M6.3 |
| `503` | The database could not be reached or did not answer within 2 s; the provider retries |
| `500` | Anything else; the provider retries |

- **Event ids**: Stripe, the event's `id`; Meta, the SHA-256 (lowercase hex) of the raw body, since Meta's payloads
  carry no event id and a retry sends the same bytes; Brevo (from M6.3), message id and event.
- **Signatures**: Stripe `Stripe-Signature` (`t=<unix>,v1=<hex>`, HMAC-SHA-256 with `STRIPE_WEBHOOK_SECRET` over
  `t + "." + raw body`; any `v1` may match); Meta `X-Hub-Signature-256` (`sha256=<hex>`, HMAC-SHA-256 with
  `META_APP_SECRET` over the raw body). Comparisons are constant time. A route whose secret is unset answers `401`.
- **Brevo's address**: `cf-connecting-ip`, else the last `x-forwarded-for` entry (the one the platform's proxy added;
  the first is whatever the sender wrote). Allowed ranges `172.246.240.0/20` and `1.179.112.0/20`; a change is a code
  change.
- **Logs** hold the route, the outcome and, for a database error, its SQLSTATE only: never a header value, body,
  event id, address or Postgres message, detail or context (they can hold payload fragments).
