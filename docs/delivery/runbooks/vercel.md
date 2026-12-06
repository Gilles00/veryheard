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
- Python version from `apps/api/.python-version` and `pyproject.toml` (`requires-python`); dependencies from `uv.lock`,
  installed by Vercel's Python builder (`uv sync --frozen --no-dev`). `apps/api/vercel.json` sets `framework: django`
  and empty `installCommand` and `buildCommand`: otherwise Vercel sees the root `turbo.json`, runs `pnpm install` and
  `turbo run build` instead, and the build fails without Django.
- Environments: **Production**; a **Custom Environment `staging`** (Pro) with the staging domains, deployed by
  `deploy.yml` with `--target=staging`; **Preview** for PR previews (staging database values from M0.10;
  `veryheard-dev` values until then, D-202). Variables per environment; secrets marked **Sensitive**; never
  `NEXT_PUBLIC_` for anything secret.
- Deployment Protection on previews (Vercel Authentication); production domains public.
- Git: previews on PR branches; automatic deployments for `develop`/`main` disabled (`git.deploymentEnabled`), the
  GitHub workflows deploy in order.
- Cron (API project): `GET /internal/jobs/<queue>` every 5 minutes as the consumer safety net (`CRON_SECRET`).

## Firewall (each project)

- Bot protection on the web apps; custom rules: rate-limit `/v1/public/*`, auth-adjacent routes and AI turns per IP;
  block `/internal/*` except from Supabase and Vercel Cron where possible (the HMAC signature is the real control).
- Attack Challenge Mode is the emergency switch during an attack (`incident-response.md`).
- No external reverse proxy in front of Vercel hosts (Cloudflare records are DNS-only), except the console (D-120).
