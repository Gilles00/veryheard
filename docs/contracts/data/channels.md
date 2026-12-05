# Data: channels (M11)

Rules: `docs/features/channels/README.md`. Pipeline: `docs/architecture/events-and-jobs.md` §5.

- `channel_connections` (tenant): WhatsApp phone number id and WABA id, email address, widget key and allowed
  domains; `status`, `last_health_check_at`, `last_error`.
- `private.channel_inbox`: `provider`, `provider_event_id` (unique with provider), `org_id?`, `payload jsonb`,
  `received_at`, `processed_at?`, `attempts`, `error?`.
- `private.outbound_jobs`: `org_id`, `message_id`, `attempts`, `next_attempt_at`, `last_error`, `dead_at?`.
- `webhook_endpoints` (tenant, Phase 2): `url`, `events text[]`, `vault_secret_id`, `is_active`.
- `api_keys` (tenant, Phase 2): `name`, `prefix`, `hash`, `scopes text[]`, `last_used_at`, `revoked_at`.
- Inbound provider events for every provider (Meta, email, voice, SMS, Stripe) land in
  `private.provider_inbox` (`platform-internals.md`), which replaces `private.channel_inbox`.
