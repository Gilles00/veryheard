# M1 work items

One file per work item, and one PR per item except the PR groups below. A migration that creates or changes RLS is always its own PR; sibling command functions on the same table share one PR where a group below says so (D-052, D-213); a read function that serves exactly one command ships in that command's PR and says so. Each item's `Effort` line names the model and effort (D-213). Gordon reviews this folder (`docs(work-items): m1`) before building starts; merging it also confirms D-181 and D-185 unless he changes them.

**Gates**: email goes through Brevo (D-183); staging and production send once Gordon has created the Brevo account and authenticated `mail.veryheard.com` (P0.5), while local and CI use the mail catcher. D-181 and D-185 DEFAULT (Auth admin API for security operations, and its journal and reconciliation) must stand before M1.4h and M1.9n. Every screen is in Figma as *draft*: no UI item starts until Gordon marks its frames Ready for dev (D-161).

| ID | Item | Kind | Depends on | Status |
|---|---|---|---|---|
| M1.1a | [Migration: profiles, organisations, permissions, role templates](M1.1a-identity-core-tables.md) | db | M0 done (M0.2, M0.3) | TODO |
| M1.1b | [Migration: memberships, scopes, branches, teams, helpers and RLS](M1.1b-memberships-helpers-rls.md) | db | M1.1a | TODO |
| M1.2a | [Migration: organisation and platform audit logs with a hash chain](M1.2a-audit-logs.md) | db | M1.1b | TODO |
| M1.2b | [Migration: domain events, routes, queues, dead letters and consumer pings](M1.2b-events-outbox.md) | db | M1.1b | TODO |
| M1.2c | [Django job consumer framework and the nightly audit anchor](M1.2c-job-consumers-audit-anchor.md) | api | M1.2a, M1.2b | TODO |
| M1.3a | [Command `auth_context`](M1.3a-auth-context.md) | cmd | M1.1b, M1.6a, M1.7a | TODO |
| M1.3b | [Command `update_my_profile`](M1.3b-update-my-profile.md) | cmd | M1.1a | TODO |
| M1.3c | [`GET`/`PATCH /v1/me` and the Supabase Auth set-up for customers](M1.3c-me-endpoints-auth-setup.md) | api, infra, auth | M1.3a, M1.3b, M1.7a | TODO |
| M1.3d | [Customer web sign-up and sign-in (C00, C02, C03, C04, C06)](M1.3d-customer-sign-in-web.md) | web, auth | M1.3c, M0.11 | TODO |
| M1.4a | [Migration: security policy, step-ups, backup codes, login activity; `aal2()` with step-ups](M1.4a-security-tables-aal2.md) | db | M1.1b, M1.2a | TODO |
| M1.4b | [Read function `my_security_overview`](M1.4b-my-security-overview.md) | cmd | M1.4a | TODO |
| M1.4c | [Command `create_backup_codes`](M1.4c-create-backup-codes.md) | cmd | M1.4a | TODO |
| M1.4d | [Command `consume_backup_code` (with `my_backup_code_hashes`)](M1.4d-consume-backup-code.md) | cmd | M1.4a | TODO |
| M1.4e | [Command `remove_my_two_step_method`](M1.4e-remove-my-two-step-method.md) | cmd | M1.4a, M1.4k | TODO |
| M1.4f | [Command `change_my_password`](M1.4f-change-my-password.md) | cmd | M1.4a, M1.4k | TODO |
| M1.4g | [Command change: `auth_context` adds `two_step`](M1.4g-auth-context-two-step.md) | cmd | M1.4a, M1.3a | TODO |
| M1.4h | [Two-step, password and session-check plumbing in Django (API)](M1.4h-two-step-api.md) | api, auth | M1.4b, M1.4c, M1.4d, M1.4e, M1.4f, M1.4g, M1.4k | TODO |
| M1.4i | [Workspace and console sign-in, forgot password, two-step check, workspace choice (A50–A53, A57, S00–S00b)](M1.4i-staff-sign-in-web.md) | web, infra, auth | M1.4h, M0.11 | TODO |
| M1.4j | [Two-step setup with an authenticator app and backup codes (A54)](M1.4j-two-step-setup-web.md) | web, auth | M1.4i | TODO |
| M1.4k | [Command `complete_auth_admin_intent` (with `due_auth_admin_intents`)](M1.4k-complete-auth-admin-intent.md) | cmd | M1.4a | TODO |
| M1.5a | [Migration: `org_invitations`](M1.5a-invitations-table.md) | db | M1.1b, M1.2b | TODO |
| M1.5b | [Command `org_invite_member`](M1.5b-org-invite-member.md) | cmd | M1.5a | TODO |
| M1.5c | [Command `org_resend_invitation`](M1.5c-org-resend-invitation.md) | cmd | M1.5b | TODO |
| M1.5d | [Command `org_revoke_invitation`](M1.5d-org-revoke-invitation.md) | cmd | M1.5a | TODO |
| M1.5e | [Read function `preview_invitation`](M1.5e-preview-invitation.md) | cmd | M1.5a, M1.4a | TODO |
| M1.5f | [Command `org_accept_invitation`](M1.5f-org-accept-invitation.md) | cmd | M1.5a, M1.4a | TODO |
| M1.5g | [Command `org_update_member`](M1.5g-org-update-member.md) | cmd | M1.5a | TODO |
| M1.5h | [Command `org_suspend_member`](M1.5h-org-suspend-member.md) | cmd | M1.5a | TODO |
| M1.5i | [Command `org_reactivate_member`](M1.5i-org-reactivate-member.md) | cmd | M1.5h | TODO |
| M1.5j | [Command `org_remove_member`](M1.5j-org-remove-member.md) | cmd | M1.5a | TODO |
| M1.5k | [Members, invitations, preview and accept endpoints, and the invitation email (API)](M1.5k-members-invitations-api.md) | api, auth | M1.5b, M1.5c, M1.5d, M1.5e, M1.5f, M1.5g, M1.5h, M1.5i, M1.5j, M1.4h | TODO |
| M1.5l | [A09 basic (members and invitations) and A58 accept an invitation](M1.5l-team-and-accept-web.md) | web, auth | M1.5k, M1.4j | TODO |
| M1.6a | [Migration: `platform_staff`, `is_platform`, the bootstrap root](M1.6a-platform-staff-table.md) | db | M1.1b, M1.2a | TODO |
| M1.6b | [Command `org_create`](M1.6b-org-create.md) | cmd | M1.6a, M1.5a, M1.4a, M1.7a | TODO |
| M1.6c | [Command `platform_add_staff`](M1.6c-platform-add-staff.md) | cmd | M1.6a | TODO |
| M1.6d | [Console: organisations registry, create a company, add platform staff (API and S02 minimal)](M1.6d-console-organisations.md) | api, web, auth | M1.6b, M1.6c, M1.5k, M1.4i | TODO |
| M1.7a | [Migration: `app_config`, feature flags, market settings](M1.7a-config-tables.md) | db | M1.1a | TODO |
| M1.7b | [Command `platform_set_flag`](M1.7b-platform-set-flag.md) | cmd | M1.7a, M1.6a | TODO |
| M1.7c | [Public app config endpoint, flag endpoint and the maintenance banner on the web apps](M1.7c-app-config-web.md) | api, web | M1.7b, M1.3c | TODO |
| M1.8 | [`pnpm db:seed-users` on the dev project only](M1.8-seed-users-dev.md) | infra | M1.5k, M1.6d, M1.4h | TODO |
| M1.9a | [Migration: email challenges, recovery requests, notice tokens, the `security` queue](M1.9a-recovery-tables.md) | db | M1.4a, M1.2b | TODO |
| M1.9b | [Command `begin_email_step_up`](M1.9b-begin-email-step-up.md) | cmd | M1.9a | TODO |
| M1.9c | [Command `verify_email_step_up`](M1.9c-verify-email-step-up.md) | cmd | M1.9b | TODO |
| M1.9d | [Command `revoke_my_session` (with `my_auth_sessions`)](M1.9d-revoke-my-session.md) | cmd | M1.4a, M1.4k | TODO |
| M1.9e | [Command `revoke_my_other_sessions`](M1.9e-revoke-my-other-sessions.md) | cmd | M1.9d, M1.4k | TODO |
| M1.9f | [Command `org_update_security_policy` (with `org_preview_security_policy`)](M1.9f-org-update-security-policy.md) | cmd | M1.4a | TODO |
| M1.9g | [Command `org_reset_member_two_step`](M1.9g-org-reset-member-two-step.md) | cmd | M1.4a, M1.5a, M1.4k | TODO |
| M1.9h | [Command `begin_recovery`](M1.9h-begin-recovery.md) | cmd | M1.9a | TODO |
| M1.9i | [Command `verify_recovery`](M1.9i-verify-recovery.md) | cmd | M1.9h, M1.4k | TODO |
| M1.9j | [Command `cancel_recovery`](M1.9j-cancel-recovery.md) | cmd | M1.9h | TODO |
| M1.9k | [Command `report_not_me`](M1.9k-report-not-me.md) | cmd | M1.9a, M1.4k | TODO |
| M1.9l | [Command `report_not_me_by_token`](M1.9l-report-not-me-by-token.md) | cmd | M1.9a, M1.4k | TODO |
| M1.9m | [System function `complete_eligible_recoveries`](M1.9m-complete-eligible-recoveries.md) | cmd | M1.9i | TODO |
| M1.9o | [Command change: `auth_context` records sign-ins](M1.9o-auth-context-sign-ins.md) | cmd | M1.9a, M1.4g | TODO |
| M1.9n | [Security, sessions and recovery endpoints; security notices; `jobs.security` (API)](M1.9n-security-recovery-api.md) | api, auth | M1.9b–M1.9m, M1.9o, M1.4h | TODO |
| M1.9p | [Passkeys: sign in, add, rename, remove (A50, A54, A55, C02, C74a)](M1.9p-passkeys-web.md) | web, auth | M1.9n, M1.4j, M1.3d | TODO |
| M1.9q | [Your security pages and the customer two-step check (A55, C74, C74b, C74c, C09)](M1.9q-security-pages-web.md) | web, auth | M1.9n, M1.4j | TODO |
| M1.9r | [Lost method and recovery, team security policy, admin two-step reset (A56, C06, A15, A09)](M1.9r-recovery-policy-reset-web.md) | web, auth | M1.9n, M1.5l | TODO |
| M1.10a | [Migration: `industries` (moved from M2.1) and `org_signup_answers`](M1.10a-industries-signup-answers.md) | db | M1.1b | TODO |
| M1.10b | [Command `org_sign_up`](M1.10b-org-sign-up.md) | cmd | M1.10a, M1.4a, M1.7a, M1.1b | TODO |
| M1.10c | [Company sign-up endpoint and screens (A23, A24, then A54 and A00)](M1.10c-company-sign-up-web.md) | api, web, auth | M1.10b, M1.4j, M1.5k | TODO |

## PR groups (D-213)

Each group is built in one session on one branch and opened as one PR; the first item holds the *Progress* section.
If the first item alone reaches ~250 changed lines (not counting generated files), the second gets its own branch
and PR instead: say so in *Progress*.

| Group | Items | Table | Branch |
|---|---|---|---|
| G1 | M1.4c `create_backup_codes` + M1.4d `consume_backup_code` | backup codes | `db/m1-backup-codes` |
| G2 | M1.5c `org_resend_invitation` + M1.5d `org_revoke_invitation` | `org_invitations` | `db/m1-invitation-resend-revoke` |
| G3 | M1.5h `org_suspend_member` + M1.5i `org_reactivate_member` | memberships | `db/m1-member-suspend-reactivate` |
| G4 | M1.9b `begin_email_step_up` + M1.9c `verify_email_step_up` | email challenges | `db/m1-email-step-up` |
| G5 | M1.9d `revoke_my_session` + M1.9e `revoke_my_other_sessions` | sessions | `db/m1-revoke-sessions` |
| G6 | M1.9h `begin_recovery` + M1.9j `cancel_recovery` | recovery requests | `db/m1-recovery-begin-cancel` |
| G7 | M1.9k `report_not_me` + M1.9l `report_not_me_by_token` | notice tokens | `db/m1-report-not-me` |

`verify_recovery` (M1.9i), `org_accept_invitation` (M1.5f) and `org_remove_member` (M1.5j) stay alone: each grants,
restores or removes access and carries its own long test matrix. With the groups, M1's 61 items are 54 PRs.

**Order**: migrations first (M1.1a → M1.1b → M1.2a, M1.2b, M1.6a, M1.7a, M1.4a, M1.5a, M1.9a, M1.10a), then each command, then its API item, then its UI item (contract → migration → API → UI). Items with no dependency between them can run in parallel in separate worktrees (D-169).

## Roadmap acceptance → where it is proven

| Acceptance (from `docs/delivery/roadmap/m1.md`) | Proven by |
|---|---|
| A business with no profile can create a company account, set up two-step and reach A00 without any invitation; a name imitating a verified company is refused | M1.10b (pgTAP), M1.10c (Playwright) |
| Customers see "Sign up or sign in"; the first sign-in creates the account | M1.3c, M1.3d |
| Owner, admin and finance cannot use the workspace without a passkey or authenticator method; an email code or backup code never satisfies that rule except to recover and set up a new method | M1.4a (`aal2_test.sql`), M1.4d, M1.4g, M1.4h (`test_mfa.py`), M1.4j, M1.9c |
| *Forgot password?* gives the same reply for known and unknown emails; a reset on an account with two-step asks for it before the new password; other sessions end after a reset | M1.4f, M1.4h (`test_password_reset.py`), M1.4i |
| Backup codes work once each, are stored hashed, and their use is emailed and listed in *Login activity* | M1.4c, M1.4d, M1.4h, M1.9n (`test_notices.py`), M1.9q |
| A member of company A cannot read or write anything of company B (pgTAP for every table; API tests for every endpoint) | Every `db` and `cmd` item; M1.3c, M1.5k, M1.6d, M1.9n (`test_isolation.py`) |
| A customer cannot read any workspace data; a person who is both customer and agent sees them separately | M1.1b, M1.3a, M1.8 (the dual-role seed user) |
| Owner/admin actions refuse without `aal2`; removed or suspended members lose access on the next request; a signed-out session's token is refused on sensitive endpoints | M1.4h (`test_auth.py`), M1.5h, M1.5j, M1.5k |
| Every role and membership change appears in the org audit log; the platform audit chain verifies | M1.2a, M1.5b–M1.5j, M1.6b, M1.6c |
| Sign-in works with Apple, Google and email in the web app on desktop, Android and iPhone browsers; Hide My Email accepted; no phone anywhere | M1.3c (manual on dev), M1.3d (Playwright, real Safari) |
