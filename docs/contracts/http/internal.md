# Internal HTTP endpoints

Not part of the public OpenAPI contract and never called by clients. Implemented in `apps/api/veryheard/jobs/`.

| Endpoint | Called by | Auth | Body | Response |
|---|---|---|---|---|
| `POST /internal/jobs/{queue}` | `pg_cron` + `pg_net` (`private.ping_consumer`) | `X-VH-Signature: t=<unix>,v1=<hex hmac>` over `t + "." + nonce + "." + raw body` with `INTERNAL_JOBS_HMAC_SECRET`, where `nonce` is the `X-VH-Nonce` header (16–256 characters, unique for 15 minutes, checked with `private.nonce_seen` after the signature, D-199); clock skew ≤ 300 s | `{ "max_messages": 50 }` | `200 { "processed": n, "retried": n, "dead_lettered": n, "remaining": n }` |
| `GET /internal/jobs/{queue}` | Vercel Cron (safety net) | `Authorization: Bearer $CRON_SECRET` | — | Same as above |
| `GET /v1/health` | Uptime checks | none | — | `200 { "status": "ok", "db": "ok", "queues": "ok", "jwks": "ok", "version": "<git sha>" }`; `503` if a dependency fails (public, no detail beyond component names) |

Queues: `notify`, `outbound`, `inbox`, `ai`, `embed`, `scan`, `outreach`, `billing`, `webhooks_out`, `exports`,
`deletions`, `security` (M1.9) (`docs/architecture/events-and-jobs.md` §2).

Rules: idempotent per message; at most 60 seconds of work per call; no personal data in responses or logs;
signature secret rotated with a dual-key window (`docs/delivery/runbooks/secrets-and-rotation.md`).

## Edge functions (Supabase)

| Function | Route | Auth | Effect |
|---|---|---|---|
| `auth-send-email` | Supabase Auth Send Email Hook | Hook signature (`SEND_EMAIL_HOOK_SECRET`, Standard Webhooks) | Sends the branded, localised email through Brevo's transactional API (D-183) |
| `webhook-ingest` | `/stripe`, `/meta`, `/email`, `/voice`, `/sms` | Each provider's signature on the raw body; `/email` (Brevo, unsigned): the webhook's bearer token `BREVO_WEBHOOK_TOKEN` and Brevo's IP ranges (D-183) | `private.ingest_provider_event(...)` → `inbox` queue; `200` within 1 s |
