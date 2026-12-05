# Data: AI intake, claims and outreach (M8, M9)

Rules: `docs/features/companies-and-claims/README.md`, `docs/features/veryheard-ai/README.md`.

## AI intake and claiming

- `ai_intake_drafts` (tenant = Veryheard's own organisation): `conversation_id`, `user_id`, `status`
  (`intake_status`), `intent` (`report_problem`, `find_company`, `question`), `target_org_id?`,
  `proposed_company jsonb` (name, industry, area, contacts with sources), `summary jsonb` (title, what happened,
  occurred on, references, desired outcome, case type hint), `attachment_ids uuid[]`, `share_email`,
  `submitted_case_id?`, `submitted_org_id?`, `client_id`. Customer reads own rows; written by `veryheard-ai` and
  `submit_intake` only.
- `ai_runs` (platform, append-only): `draft_id?`, `conversation_id`, `model`, `input_tokens`, `output_tokens`,
  `tool_calls jsonb` (names and ids, no free text), `latency_ms`, `outcome`, `safety_flags text[]`.
- `company_contact_points` (tenant): `kind`, `value`, `value_normalised`, `source` (`public_web` first, `customer`
  as fallback, D-075), `source_url?`, `added_by_user_id?`, `verification` (`contact_verification`),
  `verified_at?`, `opted_out_at?`, `bounced_at?`, `priority`. Unique `(org_id, kind, value_normalised)`.
- `outreach_calls` (tenant, append-only except result fields): `contact_point_id`, `purpose` (`call_purpose`),
  `provider`, `provider_call_id`, `scheduled_for`, `started_at?`, `ended_at?`, `outcome?` (`call_outcome`),
  `callback_at?`, `transcript_path?` (deleted after 30 days), `ai_run_id?`. Caps (3 calls per number per 30 days)
  enforced in the `outreach` job and by a check in `private.schedule_call`.
- `claim_notices` (tenant, append-only except delivery fields): `contact_point_id`, `channel`, `token_hash`
  (unique), `expires_at`, `sent_at`, `delivery_state`, `opened_at?`, `waiting_cases`.
- `org_claims` (tenant): `claimant_user_id`, `notice_id?`, `contact_point_id?`, `state` (`org_claim_state`),
  `method` (`phone`, `work_email`), `email?` (its domain must equal the listing's website domain and must not be
  a free-mail domain), `code_verified_at?`, `role_title`, `claimed_at?`, `reviewed_by?`, `reviewed_at?`,
  `decision_reason?` (frozen claims only, D-100). At most one row in `started` / `code_sent` / `code_verified` /
  `frozen` per organisation (partial unique index).
- `pending_contact_shares` (tenant): `contact_id`, `user_id`, `shared_fields text[]`, `case_id` — the D-008 consent
  given at Send case, copied to `contact_shares` when the claim completes.
- `notice_opt_outs` (platform): `kind`, `value_normalised` (unique together), `source` (`sms_stop`, `link`,
  `wrong_business`), `at`.

## Further tables and columns (D-127)

- `outreach_attempts` (tenant, append-only except result fields): generalises notices and calls:
  `contact_point_id`, `channel outreach_channel` (`email`, `sms`, `call`), `market_code`, `scheduled_for`,
  `sent_at?`, `provider?`, `provider_ref?`, `delivery_state`, `outcome?`, `opted_out_at?`. The `outreach` job
  checks `market_settings` switches, caps (3 per contact point per 30 days), business hours and
  `notice_opt_outs` on every attempt. `claim_notices` and `outreach_calls` keep their columns for the content
  of email/SMS notices and calls.
- `company_contact_points.source` adds `google_places` (stored only after independent confirmation, D-119) and
  `customer_photo` (D-083).
- `org_claims.method` stays `phone` or `work_email`; `phone` is offered only where the market allows texts or
  voice codes (D-127).
- `organisations.unclaimed_listed_at` is set by a reviewer approval when calls are off in the market (D-078).
