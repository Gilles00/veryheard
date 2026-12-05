# Data: cases and workflows (M4)

Rules: `docs/features/cases/README.md`, `docs/features/workflows-and-routing/README.md`.

## Tables

- `case_types` (tenant): `name`, `public_name`, `is_customer_selectable`, `default_workflow_template_id`,
  `default_queue_id`, `default_severity`, `is_active`.
- `resolution_codes`, `root_cause_codes` (tenant lookups).
- `org_counters` (tenant): `name` (`case_no`), `value` — gap-tolerant sequence per org.
- `workflow_templates` (tenant): `name`, `status` (`draft`, `active`, `retired`), `published_version_id?`.
- `workflow_versions` (tenant): `template_id`, `version_no`, `status` (`draft`, `published`, `superseded`),
  `published_at`, `published_by`. Immutable once published (trigger).
- `workflow_stages` (tenant): `version_id`, `key`, `name`, `milestone_key?` (a `public_milestones` key, D-104), `maps_to case_state`, `position`,
  `required_fields text[]`, `approval_role_id?`, `task_templates jsonb`.
- `workflow_transitions` (tenant): `version_id`, `from_stage_id`, `to_stage_id`.
- `ai_setup_proposals` (tenant, D-106): `created_by`, `page`, `prompt`, `items jsonb` (each: kind, target, before,
  after, rpc, args), `status` (`proposed`, `applied`, `partly_applied`, `discarded`, `expired`), `applied_items`,
  `applied_at?`. Readable by its creator and admins; written by `setup-assist` and `apply_setup_proposal`; expires
  after 24 hours **DEFAULT**.
- `public_milestones` (platform, read by all): `key`, `label` (the exact customer copy), `allowed_states case_state[]`,
  `is_active`. Kept by Veryheard (console); companies pick from it and never write customer-facing labels (D-104).
- `custom_fields` (tenant): `entity` (`case`, `contact`), `key`, `label`, `type`, `options jsonb`, `is_public`.
- `cases` (tenant): `case_no` (unique per org, shown `<PREFIX>-<n>`), `conversation_id?`, `contact_id`,
  `customer_user_id?`, `title`, `description`, `case_type_id`, `severity` (1–4), `state`, `stage_id`,
  `workflow_version_id`, `queue_id`, `owner_membership_id?`, `branch_id?`, `received_at`, `sla_policy_id?`,
  `eta_at?`, `eta_basis` (`sla_promise`, `agent`), `resolved_at?`, `resolution_code_id?`, `root_cause_code_id?`,
  `customer_confirmed_at?`, `closed_at?`, `close_reason?`, `reopen_count`, `merged_into_id?`, `related_case_id?`,
  `custom jsonb`, `is_sandbox`, `client_id`, `created_by`.
- `case_events` (tenant, append-only): `case_id`, `actor_kind`, `actor_user_id?`, `actor_membership_id?`,
  `type`, `from_value?`, `to_value?`, `reason?`, `payload jsonb`, `is_public`, `at`.
- `case_tasks` (tenant): `case_id`, `title`, `assignee_membership_id?`, `assignee_team_id?`, `stage_id?`,
  `due_at?`, `status`, `requires_approval`, `approval_outcome?`, `completed_by?`, `completed_at?`.
- `case_info_requests` (tenant): `case_id`, `fields jsonb`, `message`, `status` (`open`, `answered`, `cancelled`),
  `answer jsonb`, `answered_at`.
- `case_feedback` (tenant): `case_id`, `cycle` (reopen_count at the time), `rating` 1–5, `comment`; unique
  `(case_id, cycle)`.

## Further tables and columns

- `case_tasks.instructions text`, `case_tasks.checklist jsonb` (label, done), `case_tasks.declined_reason text`
  with status `declined` (Q-031 DEFAULT).
- `workflow_template_library` (platform, read by all members): industry templates companies start from
  (D-104), kept in console S13.
- `ai_summaries` (tenant, L3): `object_kind` (`case`, `conversation`), `object_id`, `audience`
  (`customer`, `staff`), `layer`, `summary`, `source_event_max_seq`, `model_route`, `created_at`; customer
  summaries are built from L0 only (D-085, D-122).
- `case_reminders` (tenant, L0): `case_id`, `sent_by_user_id`, `client_id`, `at` (D-088 limits enforced by
  `send_case_reminder`).
- `ai_setup_proposals` moved to `ai-and-vectors.md`.
