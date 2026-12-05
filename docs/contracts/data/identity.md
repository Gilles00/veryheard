# Data: identity and tenancy (M1)

Rules: `docs/features/identity-and-membership/README.md`, `docs/architecture/tenancy-and-permissions.md`.

## Tables

- `profiles`: `id` (= `auth.users.id`), `display_name`, `preferred_name`, `email` (verified copy from Auth; no
  phone for customers, D-095), `language` (DEFAULT `en`), `avatar_path`, `is_guest`, `status` (`active`, `deactivated`,
  `pending_deletion`), `deletion_requested_at`.
- `organisations`: `kind`, `legal_name`, `display_name`, `slug` (unique, used in workspace URLs), `country_code`,
  `timezone`, `currency`, `status`, `verification_status` (cached from the latest request), `verified_until`,
  `created_by`, `claim_status` (DEFAULT `claimed`), `origin` (DEFAULT `invited`; `self_signup` for D-170, `customer_report` for D-069), `case_prefix`,
  `unclaimed_listed_at?` (set when an unclaimed organisation's number is confirmed or a reviewer approves, D-078). An unclaimed
  organisation has `status = onboarding`, no memberships and `origin = customer_report` (D-069).
- `branches` (tenant): `name`, `address`, `region`, `is_active`.
- `teams` (tenant): `name`, `branch_id?`, `lead_membership_id?`, `is_active`.
- `permissions`: catalogue, seeded; `key` (PK), `org_kind`, `description`, `requires_aal2`.
- `org_roles` (tenant): `key`, `name`, `is_system`, `is_active`; `org_role_permissions (org_id, role_id, permission_key)`.
- `org_memberships` (tenant): `user_id`, `role_id`, `status`, `seat_type`, `title`, `invited_by`, `joined_at`,
  `availability` (`online`, `away`, `offline`), `capacity`; unique `(org_id, user_id)`.
- `membership_scopes` (tenant): `membership_id`, `scope_kind` (`branch`, `team`, `queue`), `scope_id`.
- `team_members` (tenant): `team_id`, `membership_id`.
- `org_invitations` (tenant; M1.5, by email only): `email citext not null`, `role_id` (composite FK to `org_roles`),
  `title?`, `scopes jsonb not null default '[]'` (`[{kind, id}]`, validated by the command), `token_hash bytea not null
  unique` (SHA-256 of a 32-byte random token; the raw token exists only in the email), `status invitation_status`
  (`pending`, `accepted`, `revoked`; *expired* is `pending` past `expires_at`, never stored), `expires_at` (created or
  resent + 7 days **DEFAULT**), `invited_by`, `last_sent_at`, `send_count` (≤ 5 **DEFAULT**), `accepted_at?`,
  `accepted_by?`, `revoked_at?`, `revoked_by?`. Unique `(org_id, email) where status = 'pending'`. Kept 90 days after
  it is accepted, revoked or expired, then deleted by `private.run_retention` **DEFAULT**.
- `platform_staff`: `user_id` (PK), `roles platform_role[]`, `is_active`, `mfa_enforced` (always true, D-164),
  `added_by?` (null only for the bootstrap root), `added_at`.
- `org_audit_log` (tenant, append-only): `actor_user_id`, `actor_kind` (`member`, `platform`, `system`),
  `action`, `entity`, `entity_id`, `before jsonb`, `after jsonb`, `reason`, `ip`, `at`.
- `platform_audit_log` (append-only): same shape without `org_id` requirement, plus `prev_hash`, `hash`.
- `domain_events` (append-only): `org_id?`, `type`, `version`, `aggregate`, `aggregate_id`, `payload jsonb`,
  `created_at`. Partitioned by month once large.
- `app_config`: single row per key: `min_app_version_android`, `min_app_version_ios`, `maintenance_message`,
  public flags (read by everyone, written by `platform_*` RPCs).

## M1 additions (contract completed 2026-12-05)

- **Profile creation**: trigger `private.on_auth_user_created` after insert on `auth.users` creates the `profiles` row
  (`display_name` from the provider's name when present, `email` when verified, `is_anonymous`); an update trigger
  keeps `profiles.email` equal to the verified Auth email. `app.auth_context()` creates the row too if it is missing
  (users created before the trigger, or if Supabase refuses the trigger: M1.1 records which).
- `organisations.slug`: lowercase letters, digits and hyphens, 3–40, unique, generated from the name with a numeric
  suffix on collision (`private.make_slug`). `organisations.case_prefix`: 2–4 capital letters from the name, unique
  (`private.make_case_prefix`). Neither is the public handle (`business_profiles.handle`, M2).
- `industries` (moved from M2.1 to M1.10 because A24 asks for it, D-174): `key text` PK (`^[a-z0-9_]{2,40}$`),
  `name`, `position`, `is_active`; seeded by migration; read by everyone through `GET /v1/public/industries`. M2.1
  adds `business_profiles.industry_id` referencing it.
- `private.org_signup_answers` (M1.10): `org_id` PK, `submitted_by`, `business_phone` (E.164), `website?`,
  `website_domain?` (lowercase host without `www.`), `industry_key`, `address jsonb`, `created_at`. What the owner
  entered at A24, kept for verification and for M2.1 (website, industry into `business_profiles`) and M9 (phone and
  website into `company_contact_points`, source `company`). No client grants; read only by command functions.
- `session_step_ups` adds `purpose` (`step_up`, `recovery_setup`). `private.aal2()` counts only `step_up` rows;
  a `recovery_setup` row lets the session add a passkey or authenticator app and nothing else.
- `mfa_email_challenges.code_hmac` replaces `code_hash`: HMAC-SHA256 of the 6-digit code with the API's
  `CODE_HMAC_KEY` (a 6-digit code's plain hash could be reversed). The same for recovery codes below.
- `account_recovery_requests` adds `session_id` (the session that started it), `code_hmac`, `code_expires_at`
  (10 minutes), `attempts` (≤ 5).
- `private.security_notice_tokens` (M1.9): `token_hash bytea` PK (SHA-256), `subject_user_id` (the account the
  notice is about), `recipient_user_id`, `recovery_request_id?`, `security_event_id?`, `expires_at` (7 days),
  `used_at?`. Created by the `notify` consumer when it sends a security notice; one token per recipient; used by
  `POST /v1/public/security/not-me`.

## Auth actions journal (D-185; M1.4a)

- `private.auth_admin_intents`: `id` (the operation id), `user_id` (the person whose Auth state changes), `kind`
  (`delete_factors`, `sign_out_sessions`, `set_password`), `factor_ids uuid[]`, `session_ids uuid[]`, `keep_session_id?`,
  `password_fingerprint bytea?` (SHA-256 of `auth.users.encrypted_password` when the intent was written; never the
  password), `command` (the command that wrote it), `actor_user_id`, `effects jsonb` (what completion writes: event kinds,
  organisation ids, the reset reason; no email, code or token), `status` (`pending`, `done`, `failed`, `stuck`),
  `attempts`, `last_error_code?` (no personal data), `created_at`, `completed_at?`. Unique pending row per
  `(user_id, kind)`. Kept 90 days after completion. No client grants.
- `private.session_revocations`: `id`, `user_id`, `revoked_before timestamptz`, `keep_session_id?`, `reason` (`password_changed`,
  `not_me`, `recovery_completed`, `user_request`), `intent_id?`, `created_at`. `private.session_active(p_session_id)` is false
  for a session of that person created before `revoked_before`, except `keep_session_id`. Kept 90 days.

## Auth checks (M1.4a)

Answers about the installed Supabase Auth that pick a mechanism in M1.4 and M1.9. **Not run yet** (M1.4a fills them in).

| Check | Answer | Used by |
|---|---|---|
| Can a `postgres`-owned `security definer` function read and delete `auth.sessions` rows? | — | `session_active`, `revoke_my_session`, `revoke_my_other_sessions` (else the admin API, D-181) |
| Can a user with a verified TOTP factor enrol a new factor at `aal1`? | — | Backup-code and recovery paths (`recovery_setup` sessions) |
| Does a reset-link session's JWT carry `amr` method `recovery` with a timestamp? | — | `change_my_password` rule (1) |
| Does the admin API apply the leaked-password check when it sets a password? | — | `PUT /v1/me/password` (else the Pwned Passwords range API, D-181) |
| How is a passkey sign-in reported in the JWT (`aal`, `amr`)? | — (M1.9p) | `private.aal2()` (D-164 asks M1.9 to confirm) |

## Further tables and columns

- `organisations.data_region data_region not null default 'eu'` (D-125) and `organisations.market_code text`
  (references `app.market_settings`, D-117).
- `profiles.age_confirmed_at timestamptz` (Q-029); `profiles.is_anonymous boolean` mirrors Auth.
- `domain_events` live in `app`; `org_audit_log` and `platform_audit_log` live in schema `audit`.
- `org_role_permissions` seeds include `setup.ai`, `billing.portal`, `search.semantic`.
- Roles `veryheard_api` and `service_worker` are created in the first M0 migration
  (`docs/architecture/database-ownership.md` §3).

## Two-step sign-in and recovery (D-164, D-165; M1.4, M1.9)

All in schema `private` (no client grants); Django reads and writes them through command functions as the signed-in
user or, for the email and recovery jobs, as `@system_task`.

- `org_security_policies` (tenant, in `app`): `org_id` (PK), `two_step_required_for` (`required_roles` **DEFAULT**,
  `everyone`, or `roles` with `role_ids uuid[]`), `allowed_methods text[]` (`passkey`, `totp`, `email_code`; DEFAULT
  `{passkey,totp}`), `passkeys_required_for_admins boolean` (DEFAULT false), `session_idle_hours` (DEFAULT 12),
  `updated_by`, `updated_at`. Changes need `settings.manage` at `aal2` and are audited.
- `session_step_ups`: `session_id uuid` (PK, from the JWT), `user_id`, `method` (`email_code`, `backup_code`),
  `verified_at`, `expires_at` (session end). Deleted when the session ends.
- `mfa_email_challenges`: `id`, `user_id`, `session_id`, `code_hash`, `expires_at` (10 minutes), `attempts`,
  `consumed_at`.
- `mfa_backup_codes`: `id`, `user_id`, `code_hash` (argon2id), `batch_id`, `created_at`, `used_at`. Ten per batch; a new
  batch replaces the old one.
- `account_recovery_requests` (D-173): `id`, `user_id`, `kind` (`email`, `sole_owner_email`), `email_code_verified_at`,
  `requested_at`, `eligible_at` (the same moment, or requested + 24 hours for a sole owner), `cancelled_at`,
  `completed_at`, `locked_until?` (set by *This wasn't me*, 24 hours). Completed by the system when eligible, never by
  Veryheard staff. Every step writes `security_events` and, for staff, `org_audit_log`.
- `security_events` (append-only): `user_id`, `kind` (`sign_in`, `sign_in_failed`, `new_device`, `method_added`,
  `method_removed`, `backup_codes_generated`, `backup_code_used`, `two_step_reset`, `password_changed`,
  `password_reset_requested`, `recovery_requested`, `recovery_completed`, `recovery_cancelled`, `not_me_reported`,
  `sessions_revoked`), `session_id?`,
  `device_label`, `ip_prefix` (first three octets or /48 only), `country`, `at`. Shown as *Login activity* (C74, A55);
  kept 1 year **DEFAULT**; listed in the privacy inventory.
Passkeys and TOTP factors stay in Supabase's `auth.mfa_factors` and passkey tables; Veryheard stores no copy.
