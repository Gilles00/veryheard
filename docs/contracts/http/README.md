# HTTP contract (`/v1`)

Source of truth: `openapi.yaml` (OpenAPI 3.1), split into `paths/*.yaml` and `components/*.yaml` (D-115).
Boundary rules: `docs/architecture/api-boundary.md`. Internal endpoints: `internal.md`.

## Conventions

| Topic | Rule |
|---|---|
| Base URL | `https://api.veryheard.com/v1` (staging `https://api.staging.veryheard.com/v1`) |
| Auth | `Authorization: Bearer <Supabase access token>`; security schemes `bearer`, `bearerOrAnonymous` (accepts anonymous Supabase users), none for `/v1/public/*` |
| Format | JSON, UTF-8, `snake_case`; timestamps ISO-8601 UTC; ids UUID strings; money `{ "amount_minor": 3900, "currency": "USD" }` |
| Creates | `Idempotency-Key: <uuid>` header (or `client_id` in the body for messages and cases, D-020); replay returns the original response; same key with a different body → `422 IDEMPOTENCY_MISMATCH` |
| Lists | Cursor pagination: `?cursor=<opaque>&limit=<1..100, default 30>` → `{ "items": [...], "next_cursor": "…" }` (`next_cursor` is null on the last page); messages also accept `after_seq` / `before_seq` |
| Errors | `application/problem+json`: `{ type, title, status, code, detail?, fields?, request_id }`; `code` is stable (list below); `detail` is safe for logs, never shown raw to users |
| Validation reasons | For `VALIDATION_FAILED`, each value in `fields` is a stable UPPER_SNAKE reason key listed on the operation (for example `fields.business_name: ["NAME_RESERVED"]`); clients map keys to copy and show unknown keys with the generic message |
| Tokens from links | Invitation, notice and claim-style tokens travel in a JSON body (`TokenBody`), never in an API path or query, and are compared by their SHA-256 hash; the API never logs them |
| No replay | An operation marked `x-idempotency: none` returns a secret shown once (backup codes); its response is never stored for replay |
| Rate limits | `429` with `Retry-After`; `RateLimit-Policy` / `RateLimit` headers where supported |
| Bot checks | `CF-Turnstile-Token` header on endpoints marked `x-turnstile: required` |
| Versioning | Additive changes only within `/v1`; unknown fields and enum values must be ignored or shown neutrally by clients (`x-extensible-enum`) |
| Streaming | AI turns: `text/event-stream` (events `status`, `delta`, `card`, `done`, `error`) |
| Caching | `ETag` on public company pages and app config; `Cache-Control: no-store` on everything authenticated |
| Commands | Every write (`post`, `put`, `patch`, `delete`) names the SQL command function it calls in `x-command` (`app.<name>`, D-113), or says in `x-command-reason` why it has none (for example a write that only calls Supabase Auth or a provider). Every operation has `x-milestone`, and every secured operation lists `401`. `pnpm contracts:lint` enforces these: errors for M0 and M1 operations, warnings for later milestones until their work items fix them |

## Error codes

`NOT_AUTHENTICATED` 401 · `AUTH_REQUIRED` 401 (anonymous user tried an account-only action) ·
`ACCOUNT_INACTIVE` 403 · `ORG_INACTIVE` 403 · `NOT_MEMBER` 403 · `FORBIDDEN` 403 · `MFA_REQUIRED` 403 ·
`GRANT_REQUIRED` 403 · `BLOCKED` 403 · `TURNSTILE_FAILED` 403 · `PLAN_LIMIT` 403 · `PAYMENT_REQUIRED` 402
(restricted organisation, configuration actions) · `NOT_FOUND` 404 (also "not allowed to see") ·
`LINK_EXPIRED` 410 · `INVALID_STATE` 409 · `CONFLICT` 409 · `IN_USE` 409 · `ALREADY_CLAIMED` 409 ·
`NOT_REACHABLE` 409 · `WINDOW_CLOSED` 409 · `CHANNEL_WINDOW_CLOSED` 409 · `VALIDATION_FAILED` 422 ·
`CODE_INVALID` 422 · `IDEMPOTENCY_MISMATCH` 422 · `EMAIL_MISMATCH` 403 (signed in with a different email from the
invited one) · `EMAIL_NOT_VERIFIED` 403 (the account's email is not verified yet) · `LAST_OWNER` 409 (an organisation
always keeps one active owner) · `LAST_REQUIRED_METHOD` 409 (the last passkey or authenticator app of someone who
must use two-step) · `RECOVERY_LOCKED` 409 (recovery paused for 24 hours after *This wasn't me*, D-173) · `AI_KEY_REJECTED` 422 (a company's own AI provider key was not
accepted by the provider or cannot use any model Veryheard needs; nothing is saved, D-179) · `RATE_LIMITED` 429 ·
`AI_UNAVAILABLE` 503 ·
`UPSTREAM_UNAVAILABLE` 503 (502 from a web app's same-origin `/v1` route when it cannot reach the API, D-221) · `INTERNAL` 500 · `BAD_REQUEST` 400, 413 or 415 (malformed JSON, a body over 1 MB, a
body that is not JSON) · `METHOD_NOT_ALLOWED` 405 (with `Allow`). Any operation may return the last two; they are not
listed per operation (D-205).
SQL commands raise the same codes (`P0001`, message = code); Django maps them. User-facing copy for each code:
`packages/core/errors` and the Flutter equivalent (`docs/design/foundations/copy-and-formats.md`).

## Endpoint families

| File | Prefix | Clients | Milestone |
|---|---|---|---|
| `paths/public.yaml` | `/v1/public/*`, `/v1/health` | All, signed out | M0–M2 |
| `paths/me.yaml` | `/v1/me/*` (profile, security, sessions, recovery, devices, data rights) | All signed-in | M1, M6, M14 |
| `paths/sign-up.yaml` | `/v1/sign-up/*`, `/v1/invitations/*`, `/v1/public/invitations/*` | Workspace (A23–A25, A58) | M1, M9 |
| `paths/companies.yaml` | `/v1/companies/*`, `/v1/search`, `/v1/reports` | Customer apps | M2 |
| `paths/conversations.yaml` | `/v1/conversations/*`, `/v1/messages/*` | Customer apps | M3 |
| `paths/uploads.yaml` | `/v1/uploads/*`, `/v1/attachments/*` | All | M3 |
| `paths/cases.yaml` | `/v1/cases/*` | Customer apps | M4, M5, M8 |
| `paths/notifications.yaml` | `/v1/notifications/*` | All | M6 |
| `paths/ai.yaml` | `/v1/ai/*` | Customer apps | M8 |
| `paths/claims.yaml` | `/v1/public/claims/*`, `/v1/claims/*` | Workspace (claim pages) | M9 |
| `paths/workspace.yaml` | `/v1/orgs/{org_id}/*` | Workspace, work mode (tag `work-mode`) | M1–M11 |
| `paths/billing.yaml` | `/v1/orgs/{org_id}/billing/*` | Workspace | M12 |
| `paths/widget.yaml` | `/v1/widget/*` | Widget | M11 |
| `paths/platform.yaml` | `/v1/platform/*` | Console | M1, M13 |

The files define the core operations now; each milestone's work items complete the operations it builds,
contract first.

## Authentication flows (clients ↔ Supabase Auth, then the API)

**Customers (D-094)**

- No phone sign-in for customers.
- Apple: native `signInWithIdToken({ provider: 'apple', token, nonce })` (Flutter `sign_in_with_apple`; iOS uses
  the system sheet); web `signInWithOAuth({ provider: 'apple' })`. Accept "Hide My Email" relay addresses.
- Google: native `signInWithIdToken({ provider: 'google', token })` (Flutter Google Sign-In); web
  `signInWithOAuth({ provider: 'google' })`. Request only `openid email profile`; do not import the photo.
- Email: `signInWithOtp({ email, shouldCreateUser: true, options: { captchaToken } })` then
  `verifyOtp({ email, token, type: 'email' })`. Use the 6-digit code, not the magic link, in the apps.
- After the first sign-in, `PATCH /v1/me` (display name, language, age confirmation) before the main screens.
- Anonymous (D-087) and widget guests: `signInAnonymously({ options: { captchaToken } })`; upgrade with
  `linkIdentity` (Apple or Google) or `updateUser({ email })` + verify; the user id is kept.

**Staff**: workspace `signInWithPassword` or magic link (or the customer methods); MFA enrolment and challenge
with `auth.mfa.*` when the role requires it (`MFA_REQUIRED` from the API means: challenge, refresh, retry).

- After sign-in, `GET /v1/me` → `two_step`: `satisfied` false and `enrolled` true → A53 (C09 for customers);
  `must_set_up_method` true → A54 before anything else. Email codes and backup codes go through
  `/v1/me/security/email-code*` and `/v1/me/security/backup-codes/verify`, which mark the session in Django
  (`private.session_step_ups`); Supabase TOTP and passkeys raise the session to `aal2` themselves.
- *Forgot password?*: `resetPasswordForEmail(email, { redirectTo, captchaToken })` (same reply for every email), the
  link opens A52 with a recovery session; if `two_step.enrolled`, A53 first; then `PUT /v1/me/password` (never
  `updateUser({ password })`, so the two-step rule and the sign-out of other sessions are enforced by the API).
- Invitation (A58): `POST /v1/public/invitations/preview` with the token from the link's fragment (`/invite#<token>`), sign in or sign up
  with the invited email, then `POST /v1/invitations/accept`.
- Company sign-up (A23–A24): create or sign in to the account with Supabase Auth (Turnstile), verify the email,
  then `POST /v1/sign-up/organisations`.

**After any sign-in**: `GET /v1/me` → `{ profile, memberships: [{ org_id, org_slug, org_name, kind, role_key,
permissions[], scopes, status }], platform_roles[], app_config, flags }`. If `profile.status` is not `active`,
sign out locally with "Your account is not active." Sign-out ends this device's session only
(`scope: 'local'`).

**App version gate**: compare the app version with `app_config.min_app_version_<platform>`; below it, show C08
and block. `maintenance_message` set → banner.

## Deep links

| Path | Opens |
|---|---|
| `/c/<handle>[?src=<tag>]` | Company profile (C23; C07 when signed out) |
| `/chats/<conversation_id>` | Conversation (C30) |
| `/cases/<case_id>` | Case detail (C41) |
| `/cases/<case_id>/info/<request_id>` | Provide information (C42) |
| `/account/privacy` | Privacy and data (C73) |
| `/ai` | Veryheard AI chat (C14); `/ai?company=<handle>` starts a case with that company chosen (D-078) |
| `/work/...` | Work mode targets (A31–A33, A16) for members |
| `/claim/<token>` | Redirects to `work.veryheard.com/claim/<token>` (A20; company side) |

Unknown or forbidden targets open Inbox with "That page isn't available." Domain: `veryheard.com` (D-062).
App-link files: `/.well-known/apple-app-site-association`, `/.well-known/assetlinks.json` (served by `apps/customer`).

## Push payloads

`{ "type": "message" | "case" | "notification" | "work", "target": "<deep link path>", "org_id": "…" }` plus a
short neutral title and body; no message or note text for sensitive companies and for all `work` pushes
(D-102). Open the target after loading fresh data.
