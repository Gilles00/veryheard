# Identity and membership

Who people are, how they sign in, and what their memberships let them do. Enforcement:
`docs/architecture/tenancy-and-permissions.md`; tokens: D-128.

## Identities

| Identity | Stored in | Gets access through |
|---|---|---|
| Customer | `auth.users` + `profiles` | Their own rows: `contacts.user_id = auth.uid()` |
| Guest (widget) | anonymous `auth.users` + `profiles` (`is_guest`) | The single widget conversation it started; upgrade with Apple, Google or a verified email |
| Staff (company or BPO) | same `profiles` + `org_memberships` | Active membership, role permissions, scopes, and for BPO an active grant |
| Platform staff | same `profiles` + `platform_staff` | Platform roles; content only through support access (§6) |

A person who is both a customer and a staff member uses one account; nothing they see as staff appears in the
customer app and vice versa.

## Sign-in methods

| Who | Method | Rules |
|---|---|---|
| Customer (app, web) | Sign up or sign in in one flow (D-171): Apple, Google, a 6-digit email code (D-094), or a passkey once one has been added to an existing account (D-164, D-175). The first sign-in, never with a passkey, creates the account. No phone, no password | Same verified email = one account (automatic linking); Apple "Hide My Email" accepted; Turnstile on web and on repeated code requests; order of buttons per platform (D-094) |
| Anonymous (try before sign-in, widget guest) | Supabase anonymous session with Turnstile (D-087) | Limits per device; upgrade keeps the same user id (`linkIdentity` or verified email) |
| Staff in the Veryheard app | Same as customers, with the invited email (D-102) | Roles needing two-step complete the two-step check (passkey or authenticator code) before switching to work mode |
| Company owner signing up (D-170, D-175) | Google, Apple, or email with a password or code (A23); no passkey until the account exists (added at A54); two-step set up before the workspace opens | Turnstile; sign-up limits |
| Staff on the web workspace | Join by invitation (A58), then email + password, magic link, a passkey, or the customer methods (A50) | Two-step required for owner, admin, finance (D-164); *Forgot password?* (D-165) |
| Platform staff | No sign-up; added by `root`. Email + password, then a passkey or authenticator code, on the console domain behind Cloudflare Access (S00; *Forgot password?* S00a–S00b) | `aal2` on every platform endpoint; email codes never count |

After sign-in every client calls `GET /v1/me` (profile, memberships with permissions and scopes, platform
roles, app config). `display_name` empty → profile setup (C04). Account not active → sign out locally with
"Your account is not active." App below `min_app_version_<platform>` → force update (C08).

## Two-step sign-in (D-164)

| Method | Who can use it | Counts for roles that must use two-step | Built on |
|---|---|---|---|
| Passkey (Face ID, Touch ID, Windows Hello, Android screen lock, security key) | Everyone; also a sign-in method on its own | Yes | Supabase Auth passkeys and WebAuthn factors; on in production (D-172), `passkeys_enabled` is a kill switch |
| Authenticator app (TOTP), up to 10 | Everyone | Yes | Supabase Auth TOTP factor |
| Email code (6 digits, 10 minutes) | Staff who signed in with a password, where the organisation allows it (off **DEFAULT**) | No | Django: `private.mfa_email_challenges`, then a `private.session_step_ups` row |
| Backup codes (10, single use) | Everyone with at least one other method | Only to get back in, then a new method must be set up | Django: `private.mfa_backup_codes` (argon2id hashes), then a `private.session_step_ups` row |

- **Who must**: owner, admin and finance in every organisation, every platform staff member, plus anyone the
  organisation's policy adds (A15 *Team & security*: everyone, or by role). Customers choose (C74).
- **When it is asked**: at sign-in on the web workspace and console when the person has a method; before switching
  to work mode for roles that need it; and as a step-up before any action marked `aal2` (permission catalogue below)
  when the session has not yet passed it. A step-up lasts as long as the session (staff sessions end after
  inactivity, 12 hours **DEFAULT**).
- **Setup**: from the person's security page (C74, A55) or forced at sign-in for a role that must use it (A54). The
  first method shows the 10 backup codes once, with *Download*, *Copy* and "I've saved them". Removing the last
  method of someone who must use two-step is refused.
- **Checking (`private.aal2()`)**: true when the JWT has `aal = aal2` (Supabase TOTP or WebAuthn) or a
  `private.session_step_ups` row exists for the JWT's `session_id`, the same user and an unexpired time. RLS and
  command functions call only this helper. A passkey sign-in with user verification counts as two steps **DEFAULT**
  (confirm in M1.9 how Supabase reports it in the JWT).
- **Notices**: an email for every method added or removed, backup codes used or regenerated, two-step reset by an
  admin, and sign-in from a new device. Every change writes `org_audit_log` for staff (`platform_audit_log` for
  platform staff) and a row in `private.security_events` the person sees as *Login activity*.
- **Limits**: 5 wrong codes per method per 15 minutes, then a 15-minute pause **DEFAULT**; Turnstile on repeated email
  codes; backup codes are compared in constant time and marked used in the same transaction.

## Passwords and recovery (D-165)

- Passwords only for staff on the web workspace and console. At least 12 characters **DEFAULT**, leaked-password check,
  no forced composition or expiry. Changing it from A55 asks for the current password or a two-step check.
- ***Forgot password?*** (A51 → email → A52): same reply whether or not the email has an account; the link is valid 1
  hour **DEFAULT** and works once; if the account has two-step, A53 comes before the new password is saved; then every
  other session is signed out, the person is emailed, and the change is audited.
- **Lost two-step method** (A56, C06): backup code → set up a new method at once; or an owner or admin with
  `team.manage` at `aal2` resets the member's two-step in A09 (the member is emailed and must set up two-step at the
  next sign-in; an admin cannot reset their own or an owner's); or **recover by email** (D-173): a 6-digit code to the
  verified sign-in email lets the person in at once, and they must set up a new method before anything else. The
  account's email and, for staff, every owner and admin of the organisation are told at once, with *This wasn't me*
  (signs out every session and locks recovery for 24 hours). Only a **sole owner** waits 24 hours before the email
  recovery completes; any sign-in cancels it.
- Customers have no password: losing access to their email is handled by C06 (sign in with Google or Apple, then
  change the email) as before.

## Sessions and MFA

Customers sign in with Apple, Google, an email code (D-094) or a passkey (D-164). OTP rate limits per email and per IP; CAPTCHA for anonymous sign-ins and repeated OTP requests; two-step sign-in for
the roles in D-164; session list with "sign out other devices" (C74); login activity; staff sessions expire
after inactivity (default 12 hours, org setting); deactivation, removal and suspension take effect next request. Staff may also sign in to the Veryheard app
(Apple, Google, an email code or a passkey) and switch to work mode (D-102): roles that need two-step complete the two-step check before
switching; work data is cached apart from personal data and wiped on account switch, sign-out or membership removal.

- Access tokens live 15 minutes **DEFAULT**; refresh tokens rotate; Django checks the session still exists for
  sensitive endpoints (D-128).

## Memberships and invitations

- A membership links a person to an organisation with one role, a seat type (`full`, `collaborator`,
  `bpo_pooled`), optional scopes and an availability (`online`, `away`, `offline`).
- Invitations are by email, expire after 7 days **DEFAULT**, and are single-use (token stored hashed).
  Accepting requires signing in with that email (Hide My Email cannot match; the app suggests Google or the
  email code, D-102).
- At least one active Owner always exists; ownership transfer needs `aal2`.
- Removing or suspending a membership takes effect on the next request; work-mode caches are wiped (D-102).
- A person may be a customer and a member of several organisations; data never merges between them (D-028).

## Permission model

A role is a set of permission keys. System role templates are seeded per organisation kind; admins may create
custom roles where the plan allows (`custom_roles` entitlement). A membership has one role and optional scopes.

### 4.1 Company permission catalogue

| Key | Allows | Needs `aal2` |
|---|---|---|
| `conversations.view` | See conversations in scope | |
| `conversations.reply` | Send public messages as the company | |
| `conversations.note` | Write internal notes and mention staff | |
| `conversations.assign` | Claim, transfer, close conversations | |
| `cases.view` | See cases in scope | |
| `cases.create` | Create cases, link messages | |
| `cases.own` | Be a case owner | |
| `cases.assign` | Assign cases to others, rebalance | |
| `cases.update` | Change state and stage, publish updates, set ETA, request customer info | |
| `cases.resolve` | Resolve and close cases | |
| `cases.close_unresolved` | Close as duplicate, spam or withdrawn | |
| `cases.merge` | Merge and split cases | |
| `notes.restricted` | Create restricted notes and manage their access lists | |
| `tasks.work` | See and complete tasks assigned to me or my team | |
| `tasks.assign` | Create and assign tasks | |
| `contacts.view` / `contacts.manage` | See / edit and merge contacts | |
| `contacts.export` | Export contact records | yes |
| `knowledge.view` / `knowledge.manage` | Read / edit knowledge and macros | |
| `analytics.view` | Dashboards and reports in scope | |
| `reports.export` | Export reports | yes |
| `queues.manage`, `routing.manage`, `workflows.manage`, `sla.manage` | Configure operations | |
| `profile.manage` | Edit the public business profile, request verification | |
| `channels.manage` | Connect and disconnect channels, rotate keys | yes |
| `team.manage` | Invite, suspend, change roles and scopes, reset a member's two-step sign-in (D-165) | yes |
| `roles.manage` | Create and edit custom roles | yes |
| `partners.manage` | Create, change and revoke BPO grants | yes |
| `billing.view` / `billing.manage` | See / change plan, seats, invoices | `manage`: yes |
| `privacy.manage` | Data requests, retention, legal holds | yes |
| `settings.manage` | Organisation settings, security settings (two-step policy, allowed methods, session length) | yes |
| `audit.view` | Read the organisation's audit log, including support access | |
| `ai.use` / `ai.manage` | Use AI suggestions, send AI drafts, review AI answers and open their traces / the company AI policy, AI agents (create, edit, test, publish, pause, archive) and AI use on articles (D-146, D-147, D-153, D-157; anything that lets an agent send on its own needs `aal2`); supervisors may pause AI agents working in their queues | `manage`: for mode changes |

### 4.2 Company role templates (seeded, not deletable, editable except Owner)

| Role | Permissions |
|---|---|
| Owner | Everything. At least one active owner always exists; ownership transfer needs `aal2` |
| Admin | Everything except ownership transfer and closing the organisation |
| Supervisor | All `conversations.*`, all `cases.*`, `notes.restricted`, `tasks.*`, `contacts.view`, `knowledge.view`, `analytics.view`, `reports.export`, `audit.view` |
| Agent | `conversations.view/reply/note/assign`, `cases.view/create/own/update/resolve`, `tasks.work`, `tasks.assign`, `contacts.view`, `knowledge.view`, `ai.use` |
| Collaborator | `tasks.work`; sees only cases where they hold a task or are a contributor; internal notes on those cases |
| Finance | `billing.view`, `billing.manage`, `analytics.view`, `reports.export` |

### 4.3 Scopes

Scopes on a membership (branches, teams, queues) limit which conversations and cases it sees. No scope = whole
organisation. Collaborators are always limited as in the table above.

### 4.4 Simplified matrix (blueprint §8.2)

| Resource | Customer | Company admin | Agent / collaborator | BPO agent | Platform staff |
|---|---|---|---|---|---|
| Public company profile | View | Edit own (material changes re-reviewed) | View | View client | Approve / govern |
| Customer-visible messages | Own only | Own org | Assigned / in scope | Delegated scope only | None without support access |
| Internal notes | Never | Own org | As role allows | Delegated scope only | None without support access |
| SLA and workflow rules | Public status only | Edit own | View | Read delegated | Global templates only |
| Cases and assignments | Own cases | All in own org | Assigned / queue | Grant-scoped | Metadata only |
| Seat billing | — | Own plan | No | Provider, by role | Plans and revenue |
| Verification decision | Report fraud | Submit evidence | No | No | Trust reviewers |
| Global feature flags | No | No | No | No | Product role |

## Further permissions

| Key | Allows | Needs `aal2` |
|---|---|---|
| `setup.ai` | Use Ask Veryheard AI to propose configuration changes (applying still needs each change's own permission) | |
| `billing.portal` | Open the Stripe Customer Portal and Checkout | yes |
| `search.semantic` | Semantic search over conversations and cases in scope | |

Role templates: Owner and Admin get all three; Finance gets `billing.portal`; Supervisor and Agent get
`search.semantic`.
