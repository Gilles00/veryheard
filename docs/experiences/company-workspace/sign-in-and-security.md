# Sign-in and security (workspace and console)

Rules: `docs/features/identity-and-membership/README.md` (two-step sign-in, passwords and recovery), D-164–D-166.
Customer screens are in `docs/experiences/customer/sign-in-and-account.md` (C02–C09, C74).

**Figma**: drawn on page 20 rows 0a–0c and page 25 (S00–S00b) on 2026-11-28, status *draft*; node IDs in
`docs/design/figma-index/screens/patterns.md` › Sign-up, sign-in and security. Build only what Gordon has marked
Ready for dev (D-161).

## Where things live (D-166)

| What | Where | Who |
|---|---|---|
| Company sign-up (D-170) | A23–A25 in `onboarding-claim-and-ask-ai.md` | A business owner |
| Signing in, *Forgot password?*, the two-step check, first-time two-step setup | Their own pages (A50–A54, A56) | Everyone |
| My password, passkeys, authenticator apps, backup codes, devices, login activity | *Your account → Security* (A55), opened from the name menu at the bottom of the sidebar | The person, for themselves |
| Who must use two-step, which methods are allowed, session length | A15 Settings → *Team & security* | `settings.manage` at `aal2` |
| Each member's two-step status, *Reset two-step sign-in* | A09 Team & access → member | `team.manage` at `aal2` |

## Screens (desktop 1440 first, then 1024; the same pages work on a phone browser at 393)

**A50 Sign in** `work.veryheard.com/sign-in` — Logo, "Sign in to your workspace". *Continue with a passkey*
(only when `passkeys_enabled`; the email field also offers saved passkeys through the browser's autofill),
*Continue with Google*, *Continue with Apple*, then email and password with *Forgot password?* and *Email me a sign-in
link instead*. States: wrong email or password (one message for both), too many tries (with the wait time),
Turnstile check, link sent, account suspended ("Your access to this workspace was removed. Ask your admin."),
signing in. Footer: *New to Veryheard? Create a company account* (A23) and the terms and privacy links. Staff of an
existing company join by invitation (A58), not by sign-up.

**A51 Forgot password** — Email field, Turnstile, *Send reset link*. After sending, always: "If there's an account for
<email>, we've sent a link. It works for 1 hour." with *Back to sign in* and *Didn't get it? Send again* (after 60 s).

**A52 Set a new password** — Opened from the email link. If the account has two-step, A53 first. New password with
show/hide and a strength hint (length, not composition), "At least 12 characters", leaked-password message ("This
password has appeared in a data breach. Choose another."). *Save and sign in*. Then a confirmation: "Password changed.
You were signed out everywhere else." States: link expired or used ("Ask for a new link"), saving.

**A53 Two-step check** — After the password or link, when the person has a method or the role needs one. Shows the
method used last: passkey (*Use your passkey*), authenticator code (six-cell `OtpInput`), or email code where the
organisation allows it (*Send code to* `g•••@fernway.test`). *Try another way* lists the person's other methods and
*Use a backup code*. *Can't use any of these?* → A56. There is no "remember this device" option (staff sessions
already last 12 hours **DEFAULT**). States: wrong code, too many tries (15-minute pause), passkey cancelled, verifying. The same
check opens as a dialog for a step-up before an `aal2` action ("Confirm it's you to change roles").

**A54 Set up two-step sign-in** — Forced after sign-in for a role that must use it ("Your role needs two-step sign-in"),
or started from A55. Step 1 choose: *Passkey* (recommended), *Authenticator app*, *Email code* (only where allowed and
the role does not require two-step). Passkey: name it ("MacBook Touch ID"), *Create passkey*. Authenticator: QR code,
*Can't scan? Enter this key* (grouped key with copy), six-digit check, name it. Step 2 backup codes (first method only):
10 codes in two columns, *Download*, *Copy*, *Print*, and "I've saved my backup codes" before *Done*. Nothing can be
skipped when the role requires it; others may *Do this later*.

**A55 Your account → Security & sign-in** `/account/security` (also `console.veryheard.com/account/security`) — Reached
from the account menu under the person's name at the bottom of the sidebar (*Your account*, *Security & sign-in*,
*Notifications*, *Switch workspace*, *Open the Veryheard app*, *Sign out*), which every member has whatever their role.
The page has its own settings list, like Settings: *Your account* › Profile · **Security & sign-in** · Notifications ·
Language & display · Workspaces, then *Organisation settings ↗* for those allowed. Same content and order as C74 so a
person who is both customer and staff sees one set of settings:

1. *Sign-in methods*: email, Google, Apple (linked or not), password (*Change password*; last changed date).
2. *Passkeys*: list with name, device type, added, last used; *Add a passkey*; rename; remove (two-step check).
3. *Two-step sign-in*: status (On / Off / Required by Fernway Market), authenticator apps (name, added, *Remove*),
   email codes (on or off where allowed), *Add a method* (A54).
4. *Backup codes*: "7 of 10 left", *Show new codes* (two-step check; replaces the old set).
5. *Devices*: signed-in devices with browser or app, place (country), last active, *Sign out*; *Sign out other devices*.
6. *Login activity*: the last 30 events from `security_events` (sign-in, new device, method added or removed, backup
   code used, password changed, two-step reset by an admin) with *This wasn't me* → A56 path and *Sign out other devices*.
Removing the last method is refused while a role requires two-step ("Fernway Market requires two-step sign-in for
Admins").

**A56 Can't use your two-step method** — Three paths, in this order: *Use a backup code*; *Ask an admin to reset it*
(names the workspace's owners and admins with their work email shown masked, and a *Copy request* message; an admin
resets from A09); *Recover with your email* (D-173): a 6-digit code to the sign-in email, then straight to A54 to set up a new method;
the screen says that every owner and admin of the workspace will be told. For a sole owner it explains the 24-hour wait
and shows the time left, cancelled by signing in anywhere. Locked state after *This wasn't me*: "Recovery is paused
until <time> because someone reported it."

**A57 Choose a workspace** `/select-org` — For a person with several memberships: one row per organisation (logo,
name, role, "Two-step required" when it applies), then *Personal* links to the customer app. Remembers the last
choice. (Named in M1.4; not drawn yet.)

**A58 Accept an invitation** `/invite#<token>` (the token is a URL fragment so it never reaches a server log; contract
2026-12-05) — "Grace Kim invited you to Fernway Market as Agent." Sign in or
create the account with the invited email (Google, Apple, email code, or set a password; *Sign in with a passkey* only for
someone who already has a Veryheard account, D-175), then A54 if the role needs
two-step, then A57 or straight into the workspace. States: expired, already used, signed in with another email
("Switch account"), Hide My Email cannot match (D-102). (Named in M1.5.)

**A09 member detail** (addition) — Two-step: On (methods: passkey, authenticator app) / Off / Required, not set up yet;
*Reset two-step sign-in* (two-step check, reason, confirm; never on yourself or on an owner unless you are an owner).

**A15 Settings → Team & security** (addition) — *Two-step sign-in*: Required for owner, admin and finance (fixed),
plus *Everyone* or chosen roles; *Allowed methods*: passkey and authenticator app (fixed on), email code (off
**DEFAULT**, with the warning "Email codes are weaker: anyone who can read the member's email can use them");
*Passkeys only for admins* (off **DEFAULT**); session length after inactivity (1–24 hours, 12 **DEFAULT**); SSO
(Enterprise, later). Saving needs `aal2`; members who now need two-step set it up at their next sign-in (A54), with a
count shown before saving ("4 members will be asked to set up two-step sign-in").

**S00 Console sign-in** `console.veryheard.com` — After Cloudflare Access: email and password or passkey, then A53
(passkey or authenticator only), then the console. Uses the A50–A53 layouts with the console title. There is no sign-up
in the console (D-171): `root` adds platform staff. **S00a Forgot password** and **S00b Set a new password** use the
A51 and A52 layouts with the console title; the two-step check comes first, as in the workspace. Platform staff who
lost their two-step method recover by email (D-173), behind Cloudflare Access.

## API used

Supabase Auth from the browser (password, magic link, Google, Apple, passkeys, `mfa.enroll`, `mfa.challenge`,
`mfa.verify`, `resetPasswordForEmail`). A new password is set with `PUT /v1/me/password`, not `updateUser`, so the
two-step check comes first and other sessions end (D-165, D-181 DEFAULT). Django (in `docs/contracts/http/openapi.yaml`
since 2026-12-05; also `POST /v1/me/recovery/verify`, `DELETE /v1/me/recovery/{id}`, `POST /v1/me/sessions/sign-out-others`,
`PUT /v1/me/password`, `POST /v1/orgs/{org_id}/security-policy/preview` and `POST /v1/public/security/not-me`):
`GET /v1/me/security` (methods, backup codes left, policy that applies), `POST /v1/me/security/email-code` and
`POST /v1/me/security/email-code/verify`, `POST /v1/me/security/backup-codes` (new set, needs `aal2`),
`POST /v1/me/security/backup-codes/verify`, `DELETE /v1/me/security/factors/{id}` (needs `aal2`; Django removes a factor
with the Auth admin API only after its own check), `GET /v1/me/sessions`, `DELETE /v1/me/sessions/{id}`,
`GET /v1/me/security-events`, `POST /v1/me/recovery` (email code, D-173), `POST /v1/me/recovery/not-me`,
`GET/PUT /v1/orgs/{org_id}/security-policy`, `POST /v1/orgs/{org_id}/members/{membership_id}/two-step-reset`.
