# Data: notifications (M6)

Rules: `docs/features/notifications/README.md`.

- `notifications`: `user_id`, `org_id?`, `kind`, `title`, `body`, `target` (deep link path), `read_at?`.
- `push_devices`: `user_id`, `platform` (`web`, `android`, `ios`), `token` or web-push subscription, `app_version`,
  `last_seen_at`.
- `notification_preferences`: `user_id`, `channel` (`push`, `email`; no SMS for customers, D-095), `category`, `enabled`,
  `quiet_hours jsonb`, per-org mutes in `conversations.is_muted_by_customer`.
- `notification_deliveries`: log of each attempt (`provider`, `status`, `error`).
- `push_devices.id uuid` is the handle clients use to unregister; tokens are never returned by the API.
- `notification_preferences.category` values: `messages`, `case_updates`, `nudges`, `work`,
  `account_security`, `company_joined`, `digests`.
