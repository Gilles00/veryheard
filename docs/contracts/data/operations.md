# Data: workspace operations (M10)

Rules: `docs/features/workflows-and-routing/README.md`.

- `routing_rules` (tenant): `position`, `match jsonb`, `queue_id`, `strategy` (`manual`, `round_robin`,
  `least_loaded`), `is_active`.
- `queue_members` (tenant): `queue_id`, `membership_id`.
- `saved_views` (tenant): `membership_id`, `name`, `filters jsonb`.
