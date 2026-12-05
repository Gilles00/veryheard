# Data: platform governance (M13)

Rules: `docs/features/platform-governance/README.md`.

## Tables

- `verification_requests` (tenant): `status`, `risk_tier`, `scope text[]` (`phone`, `domain`, `premises`; D-101),
  `submitted_by`, `reviewer_1?`, `reviewer_2?`, `decision_reason`, `public_explanation`, `decided_at`, `expires_at`.
- `verification_evidence` (tenant): `request_id`, `kind`, `storage_path?`, `value?` (domain, phone),
  `checked_at`, `result`, `retain_until`.
- `support_access_grants`: `org_id`, `object_kind` (`org`, `case`, `conversation`), `object_id?`, `door`
  (`tenant_invited`, `break_glass`), `requested_by`, `approved_by?`, `reason`, `ticket_ref?`, `starts_at`,
  `expires_at`, `revoked_at?`.
- `support_access_reads`: every read under a grant (`grant_id`, `entity`, `entity_id`, `at`).
- `feature_flags`: `key`, `description`, `default_on`; `feature_flag_rules`: `flag_key`, `cohort jsonb`
  (orgs, plans, markets, platforms, percentage), `on`.
- `moderation_actions`: `subject_kind`, `subject_id`, `action`, `reason`, `appeal_status`, `by`.

## Further tables and columns

- `market_settings` (platform, read by all): `market_code` (PK), `name`, `currencies text[]`,
  `stripe_tax_enabled`, `phone_region`, `outreach_email_enabled`, `outreach_calls_enabled`,
  `outreach_sms_enabled`, `outreach_hours jsonb`, `holidays_calendar_id`, `high_risk_categories text[]`,
  `min_customer_age`, `legal_doc_versions jsonb`, `legal_signoff jsonb` (who approved calls/SMS and when,
  D-127), `is_active`.
- `app_config` moves to `app` (unchanged shape) and is served by `GET /v1/public/app-config`.

## Who can read each table

| Table | Read by | Written by |
|---|---|---|
| `verification_requests`, `verification_evidence` | The organisation's members with `profile.manage` (own requests, never reviewer notes); `trust_reviewer` | Members and reviewers, each through their own command functions |
| `support_access_grants` | The organisation's members with `audit.view` (their own organisation's grants); `security_privacy` | Org admins (tenant-invited door); `platform_support` requests and `security_privacy` approves (break-glass) |
| `support_access_reads` | Same as grants | `private.has_support_access()` only (append-only) |
| `feature_flags`, `feature_flag_rules` | `product_ops`; clients see the result through `GET /v1/me` and app config | `product_ops` |
| `moderation_actions` | `trust_reviewer`; the subject sees its own action and appeal status | `trust_reviewer` |
| `market_settings` | Everyone (public fields); `legal_signoff` only platform staff | `product_ops` with `security_privacy` approval for outreach switches |

Every write above also writes `platform_audit_log` or `org_audit_log`. No table here is reachable by customers'
endpoints except their own moderation outcome.
