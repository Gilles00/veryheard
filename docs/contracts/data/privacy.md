# Data: privacy (M14)

Rules: `docs/features/privacy-and-data-rights/README.md`.

- `privacy_requests`: `subject_user_id?`, `org_id?` (routed to a company), `type` (`access`, `rectify`,
  `export`, `delete`, `object`), `status`, `due_at`, `handled_by`, `result_path?`.
- `retention_policies` (tenant, within platform limits) and `legal_holds` (tenant or platform).
- `consents` (customer-owned): `user_id`, `kind` (`company_sharing`, `terms`, `privacy_notice`, `age`),
  `version`, `value jsonb`, `at` — append-only.
- `deletion_receipts` (audit schema): request id, tables and buckets touched, counts, processors
  notified, completed at — no deleted content.
