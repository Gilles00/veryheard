# Environments and configuration

## 1. Environments

| Env | Web and API | Database | Mobile | Changed by |
|---|---|---|---|---|
| Local | `pnpm dev` (three Next.js apps), `pnpm api:dev` (Django), against the dev project | `veryheard-dev` (cloud, D-053), ref in `.env.local` | `dev` flavour on a simulator / device | Claude Code through `scripts/supabase-dev.sh` |
| CI | GitHub Actions runner | `supabase start` (local stack on the runner, Postgres 17) | Flutter tests only | Every PR |
| Preview | Vercel preview per PR (web apps and API) | **Staging** database, read-mostly, from M0.10; until then API previews read `veryheard-dev` (D-202). PRs with migrations are tested against dev, not previews | — | Vercel Git integration |
| Staging | `staging.veryheard.com`, `work.staging…`, `console.staging…`, `api.staging.veryheard.com` | `veryheard-staging` (Free, D-145) | `staging` flavour: TestFlight, Play internal | `deploy.yml` (staging) after `ci-ok` on `develop`: the database and edge functions only for now; the web and API domains wait, with PR previews standing in (D-230) |
| Production | `veryheard.com`, `work.veryheard.com`, `console.veryheard.com`, `api.veryheard.com` | `veryheard-prod` (Pro + PITR) | `prod` flavour in the stores | `deploy.yml` (production) after `ci-ok` on `main`, with approval |

Region: Supabase `eu-west-1` (Ireland); Vercel Functions `dub1` (Dublin) (D-125, D-194).

## 2. Domains

| Host | Serves | DNS (Cloudflare) |
|---|---|---|
| `veryheard.com` | Customer web app, public company pages `/c/<handle>`, widget pages, app-link files, `/.well-known/security.txt` | DNS-only → Vercel |
| `work.veryheard.com` | Workspace; claim pages `/claim/<token>` | DNS-only → Vercel |
| `console.veryheard.com` | Console | Proxied → Cloudflare Access → Vercel (exception, D-120) |
| `api.veryheard.com` | Django API | DNS-only → Vercel |
| `status.veryheard.com` | Status page (Q-041) | Provider's CNAME |
| `mail.veryheard.com` | Transactional email sending domain | Provider records + SPF/DKIM/DMARC |
| `*.staging.veryheard.com` | Staging equivalents | DNS-only |

## 3. Configuration rules

- Configuration comes from environment variables, validated at start-up (Django: a typed settings module
  that fails fast; Next.js: a Zod schema in `packages/core/env`; Flutter: `--dart-define-from-file` per
  flavour with only public values).
- `.env.example` in each app lists every variable with no values. `.env*` (except examples) are git-ignored.
- Public values (`NEXT_PUBLIC_*`, Flutter defines) are only: URLs, publishable keys, Turnstile site keys,
  restricted Maps keys, Sentry DSNs, Stripe publishable key, VAPID public key.
  On the web the exact names are (D-216): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
  `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY`, `NEXT_PUBLIC_SENTRY_DSN`,
  `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`; `packages/core/env` refuses any other.
- Runtime switches (kill switches, limits, market switches, minimum app versions) live in the database
  (`app.feature_flags`, `app.app_config`, `app.market_settings`) and are changed in the console, never by
  redeploying.

## 4. Variables

| Name | App | Secret | Notes |
|---|---|---|---|
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | all web apps (`NEXT_PUBLIC_` prefix), Flutter, API | No | D-111 |
| `SUPABASE_JWKS_URL`, `SUPABASE_JWT_ISSUER` | API | No | D-128 |
| `DATABASE_URL` (Supavisor transaction pooler, user `veryheard_api`) | API | Yes | D-113; connected with `sslmode=verify-full` against the bundled Supabase root CA (D-206); a URL asking for a weaker `sslmode` is refused |
| `INGEST_DATABASE_URL` (Supavisor transaction pooler, user `veryheard_ingest`) | edge `webhook-ingest` | Yes | D-231; set by `deploy.yml` from the GitHub Environment from M0.8's PR 2 (on dev, by Gordon); the role can only call `private.ingest_provider_event` |
| `SUPABASE_SECRET_KEY` | API (storage signing, auth admin for deletion), edge functions | Yes | Never in clients |
| `API_BASE_URL` | web apps (server only), Flutter | No | The API's origin with no path, `https://api.veryheard.com`; the client adds `/v1` from the contract (D-216) |
| `DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS` | API | Key yes | Previews add Vercel's `VERCEL_URL` and `VERCEL_BRANCH_URL` to the allowed hosts themselves; `CORS_ALLOWED_ORIGINS` lists `https://` origins of our web apps, comma-separated (empty until the web apps call the API from the browser) |
| `INTERNAL_JOBS_HMAC_SECRET`, `INTERNAL_JOBS_HMAC_SECRET_PREVIOUS` | API + Vault (for `pg_net`) | Yes | 32+ characters; the previous one is set only during a rotation (dual-key) |
| `RATE_LIMIT_SUBJECT_PEPPER` | API | Yes | 32+ characters; HMAC key for personal-data throttle subjects (IP, IP prefix; D-199, D-202); rotating it starts every count again |
| `CRON_SECRET` | API (Vercel Cron) | Yes | Vercel-managed |
| `TURNSTILE_SITE_KEY_*` / `TURNSTILE_SECRET_KEY` | web apps, Flutter / API, Supabase Auth settings | Secret yes | One widget per environment, the same key in every app of it (D-238); Cloudflare's test keys in development and CI |
| `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_API_VERSION` | API / workspace / edge `webhook-ingest` | Secret, webhook yes | Test keys until the company's Stripe account is live (D-140) |
| `GOOGLE_MAPS_SERVER_KEY` / `GOOGLE_MAPS_BROWSER_KEY` / Android, iOS keys | API / web / Flutter | Server yes; others restricted | D-119 |
| `AI_<PROVIDER>_API_KEY` (one per approved provider) | API | Yes | D-121 |
| `SEARCH_<PROVIDER>_API_KEY`, `STT_<PROVIDER>_API_KEY` | API | Yes | — |
| `VOICE_<PROVIDER>_*`, `SMS_<PROVIDER>_*` | API, edge `webhook-ingest` (signatures) | Yes | D-127, market-gated |
| `BREVO_API_KEY`, `BREVO_WEBHOOK_TOKEN` | API, edge functions (`auth-send-email`, `webhook-ingest`) | Yes | D-183; one key per environment; the webhook token is the bearer token set on Brevo's webhook |
| `SEND_EMAIL_HOOK_SECRET` | edge `auth-send-email` | Yes | Supabase hook signature |
| `META_APP_ID`, `META_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN` | API, edge `webhook-ingest` | Yes (except id) | M11 |
| `FCM_SERVICE_ACCOUNT_JSON`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | API (public key also web) | Private yes | — |
| `SENTRY_DSN_API` / `NEXT_PUBLIC_SENTRY_DSN` / `SENTRY_DSN_FUNCTIONS` | API / each web app / edge functions | No | US ingest host only (`o<id>.ingest.us.sentry.io`, D-182); optional: unset turns Sentry off (D-233); on the web set only in Vercel's Production environment, one DSN per app's project; for the edge functions a Supabase function secret that `deploy.yml` sets from the GitHub Environment (`veryheard-functions`), beside `SENTRY_RELEASE` (the deployed commit) and `SENTRY_ENVIRONMENT`, which are not secret |
| `SENTRY_AUTH_TOKEN` (secret), `SENTRY_ORG` (variable, `loomatic-systems`, D-235) | GitHub Environment `production` (CI) | Token yes | `deploy.yml` gives the token to the web builds only, which upload source maps to `veryheard-<app>` and delete them from the output; the release is the deployed commit (`SENTRY_RELEASE`). An org token scoped to releases and source maps only |
| `CLAIM_TOKEN_PEPPER`, `OTP_PEPPER` | API | Yes | Hashing tokens and codes |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | GitHub `backup` environment | Yes | Nightly backup workflow |
| Per-company channel tokens | Supabase Vault only | Yes | D-023 |
| Per-company AI provider keys (bring your own key) | Supabase Vault only; read only by the gateway's key loader | Yes | D-179 |
| Deploy credentials (`SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`, `SUPABASE_DB_PASSWORD`, `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID_*`) and the edge-function secrets `deploy.yml` sets (`STRIPE_WEBHOOK_SECRET`, `META_APP_SECRET`, `SEND_EMAIL_HOOK_SECRET`, `BREVO_API_KEY`, `BREVO_WEBHOOK_TOKEN`, `INGEST_DATABASE_URL`, `SENTRY_DSN_FUNCTIONS`), each environment holding its own values | GitHub Environments `staging`, `production`; forwarded by name to `deploy.yml` (`docs/delivery/runbooks/ci-cd.md`) | Yes | D-055 |
| `SUPABASE_DEV_PROJECT_REF`, `SUPABASE_DEV_DB_PASSWORD`, `DEV_TEST_PASSWORD`, `SUPABASE_DEV_PUBLISHABLE_KEY`, `VERCEL_AUTOMATION_BYPASS_SECRET` | root `.env.local` (guard script, dev test users, spike scripts against API previews) | Passwords and the bypass secret yes | Never in CI |

Rotation and ownership: `docs/delivery/runbooks/secrets-and-rotation.md`.
