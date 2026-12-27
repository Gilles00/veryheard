# Functions: helpers, commands and system functions

Command shape and grants: `docs/architecture/api-boundary.md` §4. Each command maps to one endpoint
(`x-command` in `docs/contracts/http/paths/*.yaml`). Signatures and examples are completed by the PR that
builds each one.

## Helper functions (`private`)

- `set_updated_at() → trigger` (M0.2): `before update … for each row` on mutable tables; sets `new.updated_at` to
  `now()` (the transaction time).
- `forbid_mutation() → trigger` (M0.2): `before update or delete … for each row` and `before truncate … for each
  statement` on append-only tables; raises `P0001` `FORBIDDEN` (detail names the operation and table). Inserts pass.
- Both are plain `plpgsql` (not `security definer`), `set search_path = ''`, and executable by no role: a trigger
  fires without `execute`, so none is granted.
- `emit_event(org_id, type, version, aggregate, aggregate_id, payload)`.
- `is_member(p_org_id) → bool`: active membership, active profile, organisation `active` or `onboarding`.
- `has_perm(p_org_id, p_perm) → bool`: membership's role holds the permission.
- `in_scope(p_org_id, p_queue_id, p_branch_id) → bool`: membership scopes allow the object.
- `grant_allows(p_client_org_id, p_perm, p_queue_id) → bool` (Phase 3): docs/experiences/bpo/README.md rule 1. Returns false until M20.
- `can_act(p_org_id, p_perm, p_queue_id default null, p_branch_id default null) → bool`:
  `(has_perm and in_scope) or grant_allows`.
- `can_see_conversation(p_id)`, `can_see_case(p_id)`: staff visibility (can_act view + collaborator task rule +
  support access).
- `is_my_conversation(p_id)`, `is_my_case(p_id)`: customer visibility via `contacts.user_id = private.uid()`.
- `is_platform(p_role) → bool`, `has_support_access(p_org_id, p_kind, p_id) → bool` (logs the read).
- `aal2() → bool`: the `aal` claim is `aal2` (M1.1); from M1.4 also true when `private.session_step_ups` has an
  unexpired `step_up` row for the JWT's `session_id` and `sub` (D-164). Never true for a `recovery_setup` row. It reads
  `aal` and `session_id` from `request.jwt.claims` with `pg_catalog`-qualified casts, as `private.uid()` reads `sub`,
  never through `auth.jwt()` (D-199 point 6).
- `next_case_no(p_org_id) → bigint`.
- `working_minutes_between(p_calendar_id, p_from, p_to) → int` (business calendars and holidays).
- `recompute_timers(p_case_id, p_now)`, `run_escalations(p_now)` (job only), `auto_close_cases(p_now)` (job only).
- `find_company_match(p_name, p_area, p_contacts jsonb) → setof (org_id, score, reason)`: normalised name
  (trigram), area and exact contact matches across claimed and unclaimed organisations (M8–M9).
- `create_unclaimed_org(p_name, p_industry_id, p_area, p_contacts jsonb, p_user_id) → org_id`: organisation,
  profile, starter case types / workflow / SLA, case prefix, contact points; refuses a duplicate contact (M8–M9).
- `complete_claim(p_claim_id)` (called by `submit_claim`, or by `platform_decide_claim` for a frozen claim, D-100): owner membership, status `active`, `pending_company` cases → `new`,
  pending shares → `contact_shares`, events and customer notifications; one transaction (M8–M9).

## Further helpers

- `layer_visible(p_layer, p_org_id, p_object_kind, p_object_id) → bool` (D-122).
- `emit_event(...)` also routes to pgmq queues via `private.event_routes` and sends realtime hints.
- `rate_limit_hit`, `idempotency_begin`, `idempotency_finish`, `nonce_seen`: below, *Request pipeline functions*.
- `uid() → uuid` (M0.3, D-199): the `sub` claim of `request.jwt.claims`, or null. Security definer functions read the
  caller with it, never with `auth.uid()`, whose unqualified casts would look types up in the session's temporary
  schema. Plain SQL, `set search_path = ''`, executable by no role (definer functions run it as its owner).
- `entitlements(p_org_id) → jsonb` (M12).
- `ingest_provider_event(p_provider, p_event_id, p_payload) → boolean` (edge function only): below, *Provider ingest*.
- `ping_consumer(p_queue)` (pg_cron → pg_net → `/internal/jobs/<queue>`).

## Request pipeline functions (M0.3, D-199)

All `security definer`, `set search_path = ''`, owned by `postgres`, time from `now()` (the transaction time); every
type name in their bodies is written `pg_catalog.<type>` and the caller comes from `private.uid()` (D-199). Errors are
`P0001` with the code as message. Tables and key format: `platform-internals.md`.

| Function | Executed by | Errors | Behaviour |
|---|---|---|---|
| `private.rate_limit_hit(p_key text, p_limit int, p_window_seconds int, out allowed boolean, out retry_after_seconds int)` | `anon`, `authenticated`, `service_worker` | `VALIDATION_FAILED` (key format; limit 1–1000; window 1–604800 seconds) | Exact rolling window: allowed while fewer than `p_limit` requests were allowed in the last `p_window_seconds`, and then the request is counted. **allowed true**: `retry_after_seconds` 0. **allowed false**: refuse with `429 RATE_LIMITED` and `Retry-After: retry_after_seconds` (when the oldest counted request leaves the window, at least 1); a refused request is not counted. Counts are kept per key, limit and window, so another limit on the same key never touches this one. The row is locked while it is counted, so concurrent requests are counted one after another. Django calls it in its own short transaction and commits before the request's transaction (api-boundary §2 step 4), so a request that fails later has still been counted |
| `private.idempotency_begin(p_route text, p_key uuid, p_request_hash text) → jsonb` | `authenticated` | `NOT_AUTHENTICATED` (no `sub` claim), `VALIDATION_FAILED`, `IDEMPOTENCY_MISMATCH` (same actor, route and key with another hash) | `p_route` is the method and the concrete path (path parameters included); `p_request_hash` the SHA-256 hex of the canonical body. The actor is `private.uid()`, never a parameter. Takes a transaction-level advisory lock on (actor, route, key), so a duplicate waits until the first request's transaction ends. Returns `null` (new: run the command, then `idempotency_finish` in the same transaction) or `{ "status_code", "response" }` (replay). A stored key older than 24 hours is removed and counts as new |
| `private.idempotency_finish(p_route text, p_key uuid, p_request_hash text, p_status_code int, p_response jsonb) → void` | `authenticated` | `NOT_AUTHENTICATED`, `VALIDATION_FAILED` (status not 200–299, response missing), `CONFLICT` (a response is already stored for the key) | Stores the 2xx response for 24 hours. Called last in the request's transaction, so a request that fails stores nothing |
| `private.nonce_seen(p_nonce text) → boolean` | `service_worker` (the `/internal/*` handler, after the signature check) | `VALIDATION_FAILED` (16–256 characters of `A-Za-z0-9+/=_.:-`) | **true**: seen before, refuse. **false**: first use, now recorded (kept 15 minutes) |
| `private.cleanup_ephemeral(p_now timestamptz) → jsonb` | `service_worker`; `pg_cron` hourly (job `cleanup_ephemeral`) | `VALIDATION_FAILED` (`p_now` null or later than `now()`, so a wrong call cannot drop keys or nonces early) | Deletes idempotency keys created at or before `p_now − 24 hours`, nonces seen at or before `p_now − 15 minutes`, buckets whose `expires_at ≤ p_now` and cron runs started at or before `p_now − 30 days`; writes one `cron_runs` row (`job = 'cleanup_ephemeral'`) and returns `{ "now", "idempotency_keys", "request_nonces", "rate_limit_buckets", "cron_runs" }` (rows deleted). A second run with the same `p_now` deletes nothing |

## Commands by milestone

| Module | RPCs |
|---|---|
| M1 | `auth_context()`, `update_my_profile`, `org_sign_up`, `org_create` (platform), `org_invite_member`, `org_resend_invitation`, `org_revoke_invitation`, `preview_invitation` (anon), `org_accept_invitation`, `org_update_member`, `org_suspend_member`, `org_reactivate_member`, `org_remove_member`, `platform_add_staff`, `platform_set_flag`, the security commands (M1.4, M1.9) and `org_update_security_policy`, `org_reset_member_two_step`: specifications in *M1 command specifications* below. Listed here before but built by the item whose screen uses them: `org_update_settings` (A00 step 1, M2.3), `org_upsert_branch` (M2.2), `org_upsert_role`, `org_set_role_active`, `org_upsert_team` (A09 complete, M10.3) |
| M2 | `get_business_by_handle`, `org_update_profile`, `org_upsert_link`, `block_business`, `unblock_business`, `submit_safety_report` |
| M3 | `start_conversation`, `send_message`, `edit_message`, `react_to_message`, `mark_read`, `create_upload`, `confirm_upload`, `agent_reply`, `add_internal_note`, `claim_conversation`, `transfer_conversation`, `close_conversation`, `set_conversation_prefs` |
| M4 | `report_issue`, `submit_case_info`, `respond_to_resolution`, `reopen_case`, `rate_case`, `withdraw_case`, `create_case`, `link_messages_to_case`, `assign_case`, `change_case_state`, `move_case_stage`, `publish_case_update`, `request_customer_info`, `set_case_eta`, `resolve_case`, `close_case`, `merge_cases`, `split_case`, `add_case_task`, `update_case_task`, `complete_case_task`, `org_upsert_case_type`, `org_save_workflow_draft`, `org_publish_workflow` |
| M5 | `org_upsert_calendar`, `org_upsert_sla_policy`, `org_set_escalation_rules`, `acknowledge_escalation` |
| M6 | `register_device`, `unregister_device`, `set_notification_preferences`, `mark_notifications_read` |
| M10 | `org_set_routing_rules`, `org_set_queue_members`, `set_my_availability`, `save_view`, `org_setup_status()` (A00 checklist; started in M2 with the profile items) |
| M11 | `org_create_widget`, `org_connect_whatsapp` (via edge function), `widget_start_session` |
| M12 | `org_change_plan` (pilot: platform only), `org_assign_seat`, `platform_upsert_plan_version` |
| M13 | `org_submit_verification`, `platform_decide_verification`, `org_invite_support_access`, `platform_request_break_glass`, `platform_approve_access`, `platform_set_org_status`, `platform_set_flag` |
| M8–M9 | `submit_intake`, `add_company_contact`, `open_claim_link` (anonymous), `start_claim`, `verify_claim_code`, `submit_claim`, `withdraw_claim`, `report_wrong_business`, `platform_decide_claim`, `platform_merge_orgs` |
| M14 | `request_my_data_export`, `request_account_deletion`, `cancel_account_deletion`, `org_handle_privacy_request`, `org_set_retention`, `platform_set_legal_hold` |

## M1 command specifications

Every command below follows `docs/architecture/api-boundary.md` §4 (`security definer`, `set search_path = ''`,
`revoke execute … from public, anon`, `grant execute … to authenticated` unless a row says otherwise), raises the
listed codes as `P0001`, writes `org_audit_log` / `platform_audit_log` through `private.audit_org(...)` /
`private.audit_platform(...)` and events through `private.emit_event(...)` in the same transaction. Tokens arrive
as `p_token_hash bytea` (SHA-256 computed by Django) and codes as `p_code_hmac bytea` (HMAC computed by Django), so
no raw secret reaches SQL or its logs. **Auth actions (D-181, D-185):** a row that ends with "then admin call(s)" is
two-phase. The command makes its checks, writes `private.auth_admin_intents` (and, for sign-outs,
`private.session_revocations`) and commits; Django makes the Auth admin call; then
`app.complete_auth_admin_intent(p_intent_id, p_outcome)` writes the row's other effects exactly once. A second pending
intent of the same kind for the same person raises `CONFLICT` (a sign-out reuses the pending one).

### Identity and organisations (M1.1, M1.3, M1.6, M1.10)

| Command → returns | Who | Checks → codes | Effects |
|---|---|---|---|
| `auth_context(p_device_label text, p_ip_prefix text, p_country text) → jsonb` (`Me`) | `authenticated` (anonymous users too) | — | Creates the caller's `profiles` row if missing; from M1.9 records `sign_in` once per `session_id` and `new_device` for an unseen device label and IP prefix in 90 days; at `aal2` cancels a `waiting` recovery request (D-173). Returns profile, active and suspended memberships with permissions and scopes, platform roles, `app_config`, flags and (M1.4) `two_step` |
| `update_my_profile(p_display_name, p_preferred_name, p_language, p_avatar_attachment_id, p_age_confirmed) → jsonb` (`Profile`) | `authenticated`, not anonymous | `AUTH_REQUIRED`, `ACCOUNT_INACTIVE`, `VALIDATION_FAILED` (`display_name`: `REQUIRED`, `TOO_LONG`; `age_confirmed`: `CANNOT_UNSET`; `language`: `UNSUPPORTED`; `avatar_attachment_id`: `NOT_AVAILABLE` until M3) | Updates `profiles`; `age_confirmed_at = now()` once. No event |
| `org_sign_up(p_business_name, p_country_code, p_address jsonb, p_business_phone, p_industry_key, p_role_title, p_website, p_timezone) → jsonb` (`OrgSignUpResult`) | `authenticated`, not anonymous | `AUTH_REQUIRED`, `ACCOUNT_INACTIVE`, `EMAIL_NOT_VERIFIED`, `RATE_LIMITED` (3 per user per day), `VALIDATION_FAILED` (reasons in `OrgSignUp`), `ALREADY_CLAIMED` (same normalised phone, or same non-free-mail website domain, on an `active` or `onboarding` organisation) | `organisations` (`origin = self_signup`, `status = onboarding`, `claim_status = claimed`, market, currency, slug, case prefix, `created_by`), `private.seed_org_roles`, `org_security_policies` (DEFAULT row), owner `org_memberships` (`title` = role), first `branches` row, `private.org_signup_answers`; audit `org.signed_up`; events `org.created`, `membership.changed` (`joined`) |
| `org_create(p_display_name, p_country_code, p_timezone, p_owner_email) → jsonb` (`{ organisation, invitation, token }`) | `authenticated`; `private.is_platform('platform_support')` and `aal2` | `FORBIDDEN`, `MFA_REQUIRED`, `VALIDATION_FAILED` (`display_name`: `NAME_RESERVED`, `NAME_IMITATES_VERIFIED`; `country_code`: `MARKET_NOT_OPEN`) | As `org_sign_up` without the owner membership and answers (`origin = invited`), plus an owner `org_invitations` row; `platform_audit_log`; event `org.created`. Django sends the invitation and strips `token` from the response |
| `platform_add_staff(p_email citext, p_roles platform_role[]) → jsonb` (`PlatformStaff`) | `authenticated`; `is_platform('root')` and `aal2` | `FORBIDDEN` (not root, or `root` in `p_roles`), `MFA_REQUIRED`, `NOT_FOUND` (no account with that verified email), `CONFLICT` (already staff with these roles) | Upsert `platform_staff` (`mfa_enforced = true`, `added_by`); `platform_audit_log`; D-167 alert for `security_privacy` |
| `platform_set_flag(p_flag_key, p_default_on, p_rules jsonb, p_reason) → void` | `is_platform('product_ops')` and `aal2` | `FORBIDDEN`, `MFA_REQUIRED`, `NOT_FOUND`, `VALIDATION_FAILED` | `feature_flags`, `feature_flag_rules`; `platform_audit_log`; event `flag.changed` |

### Invitations and members (M1.5)

| Command → returns | Who | Checks → codes | Effects |
|---|---|---|---|
| `org_invite_member(p_org_id, p_email citext, p_role_key, p_title, p_scopes jsonb) → jsonb` (`{ invitation, token }`) | `can_act(p_org_id, 'team.manage')` and `aal2` | `NOT_FOUND` (not a member), `FORBIDDEN` (owner role by a non-owner), `MFA_REQUIRED`, `ORG_INACTIVE`, `CONFLICT` (active or suspended member with that email; pending invitation exists), `VALIDATION_FAILED` (`email`: `INVALID`; `role_key`: `UNKNOWN_ROLE`, `ROLE_INACTIVE`; `scopes`: `UNKNOWN_SCOPE`) | `org_invitations` (`token_hash` = SHA-256 of `gen_random_bytes(32)`, 7 days); audit `invitation.created`; event `membership.invited` (`invitation_id`, `role_key`; no email) |
| `org_resend_invitation(p_invitation_id) → jsonb` (`{ invitation, token }`) | `team.manage` and `aal2` on the row's org | `NOT_FOUND`, `MFA_REQUIRED`, `INVALID_STATE` (accepted or revoked), `RATE_LIMITED` (5 sends) | New `token_hash`, `expires_at`, `last_sent_at`, `send_count + 1`; audit; event `membership.invited` (`resend: true`) |
| `org_revoke_invitation(p_invitation_id) → void` | `team.manage` and `aal2` | `NOT_FOUND`, `MFA_REQUIRED`, `INVALID_STATE` | `status = revoked`, `revoked_at`, `revoked_by`; audit; event `membership.changed` (`invitation_revoked`) |
| `preview_invitation(p_token_hash bytea) → jsonb` (`InvitationPreview`) | `anon`, `authenticated` | `NOT_FOUND` | Read only |
| `org_accept_invitation(p_token_hash bytea) → jsonb` (`InvitationAcceptResult`) | `authenticated`, not anonymous | `AUTH_REQUIRED`, `NOT_FOUND`, `INVALID_STATE` (revoked), `LINK_EXPIRED`, `EMAIL_NOT_VERIFIED`, `EMAIL_MISMATCH`, `ORG_INACTIVE`, `CONFLICT` (active membership created another way) | `org_memberships` insert, or a `removed` row back to `active`; invitation `accepted`; audit `member.joined`; event `membership.changed` (`joined`); D-167 alert for owner or admin. Same token again by the same person → the same result |
| `org_update_member(p_membership_id, p_role_key, p_title, p_scopes) → jsonb` (`Member`) | `team.manage` and `aal2` on the row's org | `NOT_FOUND`, `FORBIDDEN` (own role; owner role given or taken by a non-owner), `MFA_REQUIRED`, `LAST_OWNER`, `VALIDATION_FAILED` | `org_memberships`, `membership_scopes`; audit with before and after; event `membership.changed` (`role_changed`) |
| `org_suspend_member(p_membership_id, p_reason)`, `org_reactivate_member(p_membership_id)`, `org_remove_member(p_membership_id, p_reason)` → `Member` / void | `team.manage` and `aal2` | `NOT_FOUND`, `FORBIDDEN` (yourself; an owner by a non-owner), `MFA_REQUIRED`, `LAST_OWNER`, `INVALID_STATE` | `status` = `suspended` / `active` / `removed` (no row deleted); audit; event `membership.changed`. `private.is_member` is false from the next statement, so the next request fails |

### Two-step sign-in, passwords and sessions (M1.4, M1.9)

| Command → returns | Who | Checks → codes | Effects |
|---|---|---|---|
| `my_security_overview() → jsonb` (`SecurityOverview`) | `authenticated` | — | Read only (own factors from `auth.mfa_factors`, identities, backup codes left, policy, recovery state) |
| `create_backup_codes(p_code_hashes text[]) → jsonb` | `authenticated`; `aal2`, or a `recovery_setup` session that has just added a factor | `MFA_REQUIRED`, `VALIDATION_FAILED` (not exactly 10 argon2id hashes), `RATE_LIMITED` | Deletes the old batch, inserts 10 rows with a new `batch_id`; `security_events` `backup_codes_generated`; audit (staff); event `security.notice` |
| `my_backup_code_hashes() → setof (id uuid, code_hash text)` | `authenticated` | — | Read only: the caller's unused codes, for Django's argon2id check |
| `consume_backup_code(p_code_id) → jsonb` (`StepUpResult`) | `authenticated` | `CODE_INVALID` (not the caller's, or used) | `used_at = now()` where unused (one update, so a second use fails); `session_step_ups` (`backup_code`; purpose `recovery_setup` when two-step is required for the person, else `step_up`); `security_events` `backup_code_used`; audit (staff); event `security.notice` |
| `begin_email_step_up(p_code_hmac) → jsonb` | `authenticated`; email codes allowed for the person (D-164) | `FORBIDDEN`, `RATE_LIMITED` | Replaces the session's open `mfa_email_challenges` row (10 minutes); returns `challenge_id`, `expires_at` and the address for Django's email |
| `verify_email_step_up(p_challenge_id, p_code_hmac) → jsonb` (`StepUpResult`) | `authenticated`, same user and session | `NOT_FOUND`, `LINK_EXPIRED`, `CODE_INVALID` (attempts + 1), `RATE_LIMITED` (5 attempts) | `consumed_at`; `session_step_ups` (`email_code`, `step_up`); `security_events` `sign_in` step |
| `remove_my_two_step_method(p_factor_id) → void` | `authenticated`, `aal2` | `MFA_REQUIRED`, `NOT_FOUND`, `LAST_REQUIRED_METHOD` | `security_events` `method_removed`; audit (staff); event `security.notice`; then admin call: delete the factor |
| `change_my_password() → void` | `authenticated` with a membership or platform role | `FORBIDDEN` (customer, or no fresh password sign-in), `MFA_REQUIRED` (rules in `PUT /v1/me/password`) | `security_events` `password_changed`; audit per organisation; event `security.notice`; then admin calls: set the password, sign out other sessions |
| `my_auth_sessions() → jsonb` (`AuthSessionList`), `revoke_my_session(p_session_id)`, `revoke_my_other_sessions()` | `authenticated` | `NOT_FOUND`, `INVALID_STATE` (current session) | Read `auth.sessions` for `private.uid()`; revoke by deleting the `auth.sessions` row (or the admin call, per M1.4's check); `security_events` `sessions_revoked` |
| `org_update_security_policy(p_org_id, p_two_step_required_for, p_role_keys, p_allowed_methods, p_passkeys_required_for_admins, p_session_idle_hours) → jsonb` | `settings.manage` and `aal2` | `NOT_FOUND`, `MFA_REQUIRED`, `VALIDATION_FAILED` (`METHOD_REQUIRED`, `UNKNOWN_ROLE`) | `org_security_policies`; audit with before and after |
| `org_preview_security_policy(…same…) → jsonb` | `settings.manage` | as above | Read only |
| `org_reset_member_two_step(p_membership_id, p_reason) → void` | `team.manage` and `aal2` on the row's org | `NOT_FOUND`, `FORBIDDEN` (yourself; an owner by a non-owner), `MFA_REQUIRED` | Deletes the member's backup codes and step-ups; `security_events` `two_step_reset`; audit with reason; event `security.notice`; then admin calls: delete each of the member's factors |

### Auth action completion and reconciliation (M1.4, D-185)

| Command → returns | Who | Checks → codes | Effects |
|---|---|---|---|
| `complete_auth_admin_intent(p_intent_id, p_outcome) → void` (`p_outcome` `done` or `failed`) | `authenticated` (the request that wrote the intent) and `service_worker` (`jobs.security`) | `NOT_FOUND` (another person's intent, for `authenticated`); a `done` or `failed` intent is left unchanged and returns without error (idempotent) | `done`: the effects stored on the intent (security events, audit rows, notices, backup codes and step-ups removed), `completed_at`; `failed`: status only, plus `last_error_code` |
| `private.due_auth_admin_intents(p_now) → setof private.auth_admin_intents` | `service_worker` | — | Read: `pending` intents older than 2 minutes, oldest first; marks `stuck` (and writes a dead letter) those past 8 attempts or one hour |

### Recovery (M1.9, D-173)

| Command → returns | Who | Checks → codes | Effects |
|---|---|---|---|
| `begin_recovery(p_code_hmac) → jsonb` (`RecoveryRequest` + address) | `authenticated` with at least one factor | `RECOVERY_LOCKED`, `INVALID_STATE` (no factor), `RATE_LIMITED` | `account_recovery_requests` (`kind` = `sole_owner_email` for the only active owner of an organisation with no active admin, else `email`; `session_id`; code valid 10 minutes); `security_events` `recovery_requested`; event `security.notice` (account email; for staff every owner and admin of their organisations) |
| `verify_recovery(p_request_id, p_code_hmac) → jsonb` (`RecoveryRequest`) | `authenticated`, same user and session | `NOT_FOUND`, `LINK_EXPIRED`, `CODE_INVALID`, `RATE_LIMITED`, `RECOVERY_LOCKED` | `email_code_verified_at`. Kind `email`: `completed_at`, backup codes deleted, `session_step_ups` `recovery_setup`, `security_events` `recovery_completed`, event `security.notice`; then admin calls: delete every factor, sign out other sessions. Kind `sole_owner_email`: `eligible_at = now() + 24 hours` |
| `cancel_recovery(p_request_id) → void` | `authenticated`, own request | `NOT_FOUND`, `INVALID_STATE` | `cancelled_at`; `security_events` `recovery_cancelled` |
| `report_not_me(p_recovery_request_id, p_security_event_id) → void` | `authenticated` | — | Cancels open requests; `locked_until = now() + 24 hours`; `security_events` `not_me_reported`; audit (staff); event `security.notice`; then admin call: sign out every other session |
| `report_not_me_by_token(p_token_hash) → void` | `anon`, `authenticated` | `NOT_FOUND`, `LINK_EXPIRED` (used or older than 7 days) | `used_at`; the same effects for the notice's `subject_user_id`, signing out every session of that account (admin call) |
| `private.complete_eligible_recoveries(p_now) → int` | `service_worker`, `pg_cron` every minute | — | Completes `waiting` requests whose `eligible_at ≤ p_now` and that are not cancelled or locked (backup codes deleted, event `security.recovery_completed` for the `security` consumer to delete factors by admin call); idempotent |
| `private.bootstrap_root(p_email citext) → void` | `postgres` only (SQL editor, once per environment) | raises if any root exists or no verified account has that email | `platform_staff` with `{root}`; `platform_audit_log` |

### Audit and events (M1.2)

`private.audit_org(p_org_id, p_action, p_entity, p_entity_id, p_before jsonb, p_after jsonb, p_reason)` and
`private.audit_platform(p_action, p_entity, p_entity_id, p_before, p_after, p_reason)` take the actor from
`private.uid()` (or `system` under `service_worker`), keep `ip` as the IP prefix Django sets for the transaction
(`set_config('request.vh.ip_prefix', …, true)`), never store bodies,
emails or tokens in `before`/`after`, and for the platform log compute `hash = sha256(prev_hash || canonical row)`
under `pg_advisory_xact_lock` so the chain has one order. `private.verify_platform_audit_chain()` returns the first
broken id or null; `jobs.audit_anchor` (`@system_task`, nightly) copies the newest hash to R2 with object lock
(D-167).

## Further commands

| Milestone | Commands |
|---|---|
| M3 | `unsend_message`, `pin_message`, `unpin_message`, `upsert_saved_reply`, `ingest_channel_message` (system) |
| M4 | `decline_case_task` (Q-031) |
| M7 | `private.record_ai_run` (system), `private.upsert_embeddings` (system) |
| M8 | `create_ai_session`, `update_ai_draft` (customer's own draft), `send_case_reminder` (D-088), `transfer_anonymous_draft` (on sign-in, D-087) |
| M9 | `send_claim_code`, `report_not_real_business`, `private.schedule_outreach` (system, market-gated) |
| M10 | `apply_setup_proposal` |
| M12 | `private.sync_subscription_from_stripe`, `private.record_usage`, `org_assign_seat` (now updates the Stripe quantity through `jobs.billing`) |
| M13 | `platform_set_market_settings`, `platform_set_ai_route` |
| M14 | `private.run_deletion(p_request_id)` (system, writes `audit.deletion_receipts`) |

## Provider ingest (M0.8, D-231)

`security definer`, `set search_path = ''`, owned by `postgres`, every type written `pg_catalog.<type>`; errors are
`P0001` with the code as message. Table and queue: `platform-internals.md` › Provider ingest.

| Function | Executed by | Errors | Behaviour |
|---|---|---|---|
| `private.ingest_provider_event(p_provider text, p_event_id text, p_payload jsonb) returns boolean` | `veryheard_ingest` only | `VALIDATION_FAILED` (provider not `stripe`, `meta`, `email`, `voice` or `sms`; event id null, not 1–255 characters or not printable ASCII without spaces; payload null, not a JSON object, or over 2 MiB as text) | Stores the event in `private.provider_inbox` and sends `{"inbox_id", "provider"}` to queue `inbox` in the same transaction, then returns `true`. A replay (same provider and event id) changes nothing, sends nothing and returns `false`. The caller has already verified the provider's signature; the function trusts nothing else in the payload |

## System functions (`private`, executed by `service_worker` or `pg_cron`)

`run_escalations(p_now)`, `recompute_due_timers(p_now)`, `auto_close_cases(p_now)`, `expire_grants(p_now)`,
`pending_company_followups(p_now)`, `run_retention(p_now)`, `refresh_rollups(p_now)`,
`cleanup_ephemeral(p_now)`, `verify_platform_audit_chain()`, `ping_consumer(p_queue)`,
`ingest_provider_event(...)`, `ingest_channel_message(...)`, `sync_subscription_from_stripe(...)`.

## Views (all `security_invoker = true`)

`public_business_profiles` (safe public fields plus `claim_status`; claimed active companies, and unclaimed ones
only once `unclaimed_listed_at` is set, D-078; never contact points, case counts or reply times for unclaimed),
`my_company_cards` (name, initials, industry, area and claim status of companies the customer has a conversation
with, claimed or not), `my_conversations` (customer list with last message, unread,
company display), `my_cases` (customer list with customer label and next step), `case_public_timeline`
(customer-visible events + public messages for one case), `inbox_conversations` (staff list with unanswered
time, assignee, SLA badge), `case_list` (staff), `my_tasks`, `queue_health` (counts by queue, at risk,
breached).

- `my_needs_you` (live cards, D-091), `my_ai_sessions`, `inbox_items`, `org_billing_summary`.
