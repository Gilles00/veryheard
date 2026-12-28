# Vercel

## Projects (one Vercel team, Hobby plan, D-230)

| Project | Root directory | Framework | Domains |
|---|---|---|---|
| `veryheard-api` | `apps/api` | Django (Python runtime, auto-detected from `manage.py`) | `api.veryheard.com`, `api.staging.veryheard.com` |
| `veryheard-customer` | `apps/customer` | Next.js | `veryheard.com`, `staging.veryheard.com` |
| `veryheard-workspace` | `apps/workspace` | Next.js | `work.veryheard.com`, `work.staging.veryheard.com` |
| `veryheard-console` | `apps/console` | Next.js | `console.veryheard.com` (behind Cloudflare Access), `console.staging.veryheard.com` |

## Settings

- Function region `dub1` for every project (matches Supabase `eu-west-1`, D-194); Fluid compute on. Vercel builds the
  Django API as **one function** (`veryheard/wsgi.py`), so `maxDuration` is one value for every route: 60 s in M0
  (`vercel.json`). The AI turn stream (M8) gets its own entrypoint or a longer limit, decided with spike (c) (D-202).
  Settings: `veryheard.settings.prod` (the default of `manage.py` and `wsgi.py`).
- Python version from `apps/api/.python-version` and `pyproject.toml` (`requires-python`). Vercel sees the root
  `turbo.json` and would run `pnpm install` and `turbo run build` (empty values count as unset), so
  `apps/api/vercel.json` sets `framework: django`, `installCommand: uv sync --locked --no-dev --no-editable` (into the
  Python builder's virtual environment, exactly as `uv.lock` says) and `buildCommand: python manage.py check`, which
  imports the settings and URLs and fails the build when a variable is missing or malformed.
- Environments: **Production**, deployed by `deploy.yml`; **Preview** for PR previews (staging database values from
  M0.10; `veryheard-dev` values until then, D-202). No staging deployment for now: custom environments need Pro, and
  the team stays on Hobby, so the staging domains in the table above wait for a later decision (D-230). Variables per environment; secrets marked **Sensitive**; never
  `NEXT_PUBLIC_` for anything secret.
- Web projects (`veryheard-customer`, `-workspace`, `-console`): **Automatically expose System Environment Variables
  stays off**. It would add `NEXT_PUBLIC_VERCEL_*` names, which `packages/core/env` refuses (D-216), so every request
  would get a 500. An app that needs a Vercel system value names it as a plain server variable in its schema.
- Deployment Protection on previews (Vercel Authentication); production domains public. Until M0.10 deploys production, the web projects
  protect all deployments, production URLs included (D-222).
- Git: previews on PR branches; automatic deployments for `develop`/`main` disabled (`git.deploymentEnabled` in each
  project's `vercel.json`), the GitHub workflows deploy in order.
- Ignored Build Step (D-225): each project's `vercel.json` sets `ignoreCommand` to
  `sh ../../scripts/vercel-ignore-build.sh <project>`, so a push builds a project only when it changed something that
  project is built from since its last successful deployment on that branch (`VERCEL_GIT_PREVIOUS_SHA`). A web app
  skips only when every changed file is under `docs/`, `.claude/`, `.codex/`, `.opencode/`, `.agents/`, `.github/`,
  `supabase/`, `scripts/`, `apps/api/`, `apps/mobile/` or another web app, is Markdown at the root, or is
  `opencode.jsonc`; the API builds only for changes under `apps/api/`. A redeploy, a previous commit missing from the
  shallow clone and any `git` error all build. The web projects never get `VERCEL_GIT_PREVIOUS_SHA` (their system
  variables stay unexposed, D-216), nor does a branch's first deployment; then the script fetches `develop` from
  `https://github.com/Gilles00/veryheard.git` (Vercel's clone has no `origin`) and compares the branch with it. A
  branch equal to `develop`, or a failed fetch (as when the repository is private), builds (D-229).
  The dashboard's Ignored Build Step command stays empty, so the rule lives in the repository; a new path that a
  build reads belongs on neither list (it then builds by default) unless the script and its test change with it.
- Web Preview variables until M0.10: `veryheard-dev`'s URL and publishable key, and `API_BASE_URL` set to the staging
  API origin (D-222).
- Sentry (D-182, D-233, D-235): each web project's `NEXT_PUBLIC_SENTRY_DSN` (its own project's US DSN in the
  `loomatic-systems` organisation; the API's is `SENTRY_DSN_API`) is set in **Production** only (done 2026-12-28), so previews report nothing; it is a build-time value, so changing it needs a new deployment.
  Source maps are uploaded by `deploy.yml`'s build, never by Vercel: the token lives only in the GitHub Environment
  `production` (`environments-and-config.md` §4). In each Sentry project turn on *Prevent storing of IP addresses*
  and server-side data scrubbing, as a second line behind the apps' own scrubber.
- Cron (API project): `GET /internal/jobs/<queue>` every 5 minutes as the consumer safety net (`CRON_SECRET`).

## Firewall (each project, M0.9c)

Gordon applies these in each project's **Firewall → Rules** (or `vercel firewall …`, then `vercel firewall publish`)
and writes the date under *Applied*. Each rule starts as **Log** for a week of real traffic, then gets the action in
the table. The application's own checks stay the real controls: the HMAC signature on `/internal/*`, Django's
throttles, Turnstile and Supabase Auth's rate limits. No external reverse proxy sits in front of Vercel hosts
(Cloudflare records are DNS-only), except the console (D-120).

**What Hobby allows** (Vercel docs, checked 2026-12-29): 3 custom rules per project, of which at most **1** is a rate
limit; rate limits count per IP or JA4 digest in a fixed window of 10 s to 10 min, with 1,000,000 allowed requests
included; 10 IP blocks; the Log, Deny, Challenge, Bypass and Redirect actions of custom rules; **no** IP bypass rules, persistent actions, OWASP core ruleset or bot conditions (those need
Pro or Priority projects). Bot Protection (Log or Challenge) and AI Bots (Log or Deny) managed rulesets are on every
plan; Bot Protection lets verified bots through (Googlebot, `sentry-uptime-monitoring-bot` …). Rate-limit counters
are per Vercel region. Supabase's outgoing addresses are not fixed, so no rule can allow "only Supabase".

**A limit the API edge cannot see past**: the web apps forward browser calls to the API from their own functions
(`packages/core/src/api/forward.ts`), so on `veryheard-api` every web user shares the web functions' addresses.
Per-IP limits for browsers therefore sit on the web projects, where the address is the person's; the API project's
limit is for direct callers (the mobile apps, scripts) and is set high enough for the forwarded traffic.

Auth-adjacent paths (the rate-limit rules' **paths**): `/v1/public/` (starts with), `/v1/me/security`,
`/v1/me/recovery`, `/v1/me/password`, `/v1/sign-up/`, `/v1/invitations/accept`, `/v1/claims`, `/v1/widget/sessions`
(each starts with), and `/v1/ai/sessions/` with `/turns` at the end (expression `^/v1/ai/sessions/[^/]+/turns$`).
Sign-in itself goes to Supabase Auth, not to Vercel; its limits live in `supabase.md`.

### `veryheard-api`

| # | Rule | Conditions | Action |
|---|---|---|---|
| 1 | `internal-unsigned` | Request Path starts with `/internal/` AND Request Header `x-vh-signature` does not exist AND Request Header `authorization` does not exist | Deny |
| 2 | `unknown-paths` | Request Path does not start with `/v1/` AND does not start with `/internal/` AND does not equal `/.well-known/security.txt` | Deny |
| 3 | `rate-auth-public` | Any auth-adjacent path above; key IP; window 60 s; limit 300 | Rate limit (429) |

Bot Protection **Off** and AI Bots **Off**: every caller is a program (the apps, `pg_net`, Vercel Cron, Sentry
Uptime), and a JavaScript challenge would break them. Rule 1 keeps unsigned noise off the function (both real callers
always send one of the two headers, `docs/contracts/http/internal.md`); it is not a control, since anyone can send a
header. Rule 2 answers scanners (`/wp-admin`, `/.env` …) before a function starts.

### `veryheard-customer` and `veryheard-workspace`

| # | Rule | Conditions | Action |
|---|---|---|---|
| 1 | `well-known` | Request Path starts with `/.well-known/` | Bypass (first, so Bot Protection does not challenge the programs that read these files: `security.txt` tools, and Apple's and Google's fetchers of `apple-app-site-association` and `assetlinks.json`, `docs/contracts/http/README.md`) |
| 2 | `scanner-probes` | Request Path matches `(?i)(\.(env\|git\|php\|bak\|sql\|ini)$\|/wp-(admin\|login\|content)\|/\.git/)` | Deny |
| 3 | `rate-auth-public` | Any auth-adjacent path above; key IP; window 60 s; limit 60 | Rate limit (429) |

Bot Protection **Challenge** (Log for the first week); AI Bots: AI Crawlers **Deny**, AI Assistants **Off** (people
asking an assistant about a public company page still get an answer). The same-origin `/v1` route is called by the
page's own scripts, which already passed any challenge.

### `veryheard-console`

| # | Rule | Conditions | Action |
|---|---|---|---|
| 1 | `access-only` | Environment equals Production AND Request Header `cf-access-jwt-assertion` does not exist | Deny |

Cloudflare Access (D-120) adds `Cf-Access-Jwt-Assertion` to every request it lets through, so this turns away
requests that reach the production `*.vercel.app` URL around Access. A header can be forged, so the console's own
sign-in and two-step check stay the control. Bot Protection **Off**: Cloudflare proxies the console, and Vercel's
ruleset does not work behind a reverse proxy.

### Emergencies

**Attack Challenge Mode** (every plan) is the switch during an attack (`incident-response.md`); turning it on
challenges every visitor but verified bots, so on `veryheard-api` it also stops the mobile apps and the job calls.
On Hobby a bad address is blocked by hand in **IP Blocking** (10 entries per project).

### Applied

| Date | Project | Rules | By |
|---|---|---|---|
| — | all four | Waiting: no production domain resolves yet (2026-12-29); apply once `cloudflare.md`'s records are in | Gordon |
