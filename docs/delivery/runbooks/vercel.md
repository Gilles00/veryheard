# Vercel

## Projects (one Vercel team, Pro plan)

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

## Firewall (each project)

- Bot protection on the web apps; custom rules: rate-limit `/v1/public/*`, auth-adjacent routes and AI turns per IP;
  block `/internal/*` except from Supabase and Vercel Cron where possible (the HMAC signature is the real control).
- Attack Challenge Mode is the emergency switch during an attack (`incident-response.md`).
- No external reverse proxy in front of Vercel hosts (Cloudflare records are DNS-only), except the console (D-120).
