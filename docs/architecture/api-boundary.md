# API boundary: DRF endpoints, internal commands, direct services

Three ways code reaches data (D-111, D-113). Anything not listed here is not allowed.

## 1. Who calls what

| Caller | DRF `/v1` (public API) | `/internal/*` (jobs, hooks) | SQL command functions | Supabase Auth | Realtime | Storage |
|---|---|---|---|---|---|---|
| Customer web, Flutter, widget | ✅ bearer token | ❌ | ❌ | ✅ | ✅ join private topics | ✅ upload/download only through signed URLs from the API |
| Workspace and console web | ✅ | ❌ | ❌ | ✅ | ✅ | ✅ signed URLs |
| Django request handlers | — | — | ✅ as `authenticated` (caller's claims) or `anon` | JWKS; the admin API only through `core/auth_admin.py` for the D-181 security operations, after their command has journalled an intent (D-185) | `realtime.send` happens in SQL triggers | ✅ signs URLs with the service key (scoped helper) |
| Django job consumers (`@system_task`) | — | ✅ receives | ✅ `private.*` system functions as `service_worker` | Admin API for account deletion and `jobs.security` (D-181) | — | ✅ delete / scan objects |
| `pg_cron` | — | ✅ via `pg_net` (signed) | ✅ `private.*` | — | — | — |
| Edge functions | — | — | ✅ `private.ingest_provider_event` only | Auth hook payloads | — | — |

## 2. The public API (`apps/api`, contract `docs/contracts/http/`)

- Base URL `https://api.veryheard.com/v1` (staging `api.staging.veryheard.com`). JSON only, UTF-8, `snake_case`
  fields, ISO-8601 UTC timestamps, UUIDs as strings, money as `{ amount_minor, currency }`.
- **Families** (one path file each): `me` (profile, memberships, devices, preferences, data rights),
  `companies` (public profiles, search, links, blocks, reports), `conversations` and `messages`, `cases`,
  `uploads` and `attachments`, `ai` (sessions, turns, drafts, companion), `notifications`, `claims`,
  `workspace` (`/v1/orgs/{org_id}/...`: inbox, cases, tasks, configuration, team, channels, analytics,
  setup assist), `billing` (`/v1/orgs/{org_id}/billing/...`), `console` (`/v1/platform/...`), `widget`
  (`/v1/widget/...`), `public` (unauthenticated: company page by handle, claim landing, app config).
- **Every endpoint declares** in code and contract: authentication (`bearer`, `bearer-or-anonymous`, `none`),
  permission keys, throttle scope, Turnstile requirement, idempotency (creates), error codes, and the SQL
  command or view it uses.
- **Request lifecycle** (middleware and DRF order):
  1. Request id (`X-Request-Id`, generated if absent), structured log context, security headers (D-129).
  2. CORS allow-list (our origins + registered widget domains for `/v1/widget/*` only).
  3. `SupabaseJWTAuthentication`: verify the bearer token against JWKS (D-128); reject `alg=none`,
     unknown `kid` after one JWKS refresh, wrong `iss`/`aud`, expired tokens. Anonymous Supabase users
     (`is_anonymous = true`) are accepted only on endpoints marked `bearer-or-anonymous`.
  4. Throttles (D-131) by scope: `private.rate_limit_hit` as the request's role (`authenticated`, or `anon` for
     endpoints marked `none`), with personal-data subjects hashed, in its own short transaction committed before
     step 7, so a request that fails later has still been counted (D-199); `429` with `Retry-After` set to the
     function's `retry_after_seconds`.
  5. Turnstile verification for marked endpoints (`CF-Turnstile-Token` header, verified server-side,
     single use).
  6. Idempotency: creates require `Idempotency-Key` (UUID) or a `client_id` field. For a key, step 7's transaction
     starts with `private.idempotency_begin` (caller, method and concrete path, request hash): a replay returns the stored response; a
     different body with the same key → `422 IDEMPOTENCY_MISMATCH`. It ends with `private.idempotency_finish`, which
     keeps a 2xx response for 24 hours; a failed request keeps nothing, so its retry runs again (D-199).
  7. One database transaction: `set local role authenticated` (or `anon` for `none`),
     `set_config('request.jwt.claims', …, true)`, `set local statement_timeout = '5s'` (AI and exports use
     job queues instead of long statements).
  8. DRF permission class (`HasPermission('cases.update')`) for an early `403`/`404`; the command re-checks.
  9. Serializer validation → command call (`app.<name>(...)`) or view query → response serializer.
  10. Errors: SQL `P0001` codes and Django exceptions become `application/problem+json`
      (`docs/contracts/http/components/errors.yaml`); never a stack trace or SQL text.
- **Forbidden in API code**: ORM `save()`/`create()`/`update()`/`delete()` on business models; raw SQL
  string formatting (use parameters); a service connection outside `@system_task`; reading `internal_notes`
  in any customer-facing module (`domains/customer_*`); returning fields not in the contract.

## 3. Internal endpoints (`/internal/*`)

- `POST /internal/jobs/{queue}`: drains up to N messages from a pgmq queue (`docs/architecture/events-and-jobs.md`).
- `POST /internal/hooks/{name}`: reserved for Supabase hooks that must run in Python (none at launch).
- Authentication: `X-VH-Signature: t=<unix>,v1=<hmac_sha256(secret, t + "." + nonce + "." + body)>` with the nonce
  from `X-VH-Nonce`, so a captured request cannot be sent again under a new nonce (D-199); requests older than 5
  minutes or whose nonce was seen before (`private.nonce_seen`) are refused. Vercel Cron requests carry
  `Authorization: Bearer $CRON_SECRET` instead. Not in the public OpenAPI file; documented in
  `docs/contracts/http/internal.md`.
- Vercel Firewall blocks `/internal/*` from everything except Supabase egress and Vercel Cron where
  possible; the signature is the real control.

## 4. SQL command functions (`app.*`)

- One function per business operation (`app.send_message`, `app.report_issue`, …): `security definer`,
  `set search_path = ''`, `revoke execute from public, anon`, `grant execute to authenticated` (customer and
  staff commands) or to `service_worker` (system commands in `private`).
- Shape: authenticate (`private.uid()` not null, profile active) → load target row → derive `org_id` from the
  row → organisation active → `private.can_act(org_id, permission, queue, branch)` → `aal2` where required
  → validate → change → `case_events` (where relevant) and `private.emit_event(...)` → return a JSON object
  that matches the contract's response schema.
- Catalogue, signatures and error codes: `docs/contracts/data/functions.md`.

## 5. Direct Supabase services from clients

| Service | Allowed | Rules |
|---|---|---|
| Auth | Sign-in with Apple, Google, email OTP; anonymous sign-in (Turnstile) where D-087 allows; MFA enrol/challenge; refresh; sign-out (`scope: local`) | Publishable key only; redirect URLs allow-listed per app and environment |
| Realtime | Join private channels in `docs/contracts/realtime/README.md`; Presence and client Broadcast only on topics marked "client may send" (typing) | Authorised by RLS on `realtime.messages`; payloads are hints → refetch through the API |
| Storage | `PUT` to a signed upload URL; `GET` a signed download URL | URLs from the API only, 5-minute lifetime; buckets private; no direct list or read policies for clients |
| Data API (PostgREST), GraphQL | **Not used** | No business schema exposed; `public` empty; GraphQL extension disabled |

## 6. Versioning and compatibility

- `/v1` changes are additive: new endpoints, new optional fields, new enum values (clients render unknown
  values neutrally). Removing or renaming anything needs `/v2` and a deprecation window agreed with the
  mobile release plan (D-060). `Deprecation` and `Sunset` headers announce removals.
- CI: `oasdiff breaking` against the PR's target branch (`develop`, or `main` for hotfix and release PRs, D-214); schema drift between `drf-spectacular` output and the contract
  fails the build; generated clients must be up to date (`pnpm codegen` leaves no diff).
