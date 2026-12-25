# Deployments

Environments and domains: `docs/architecture/environments-and-config.md`. Claude Code never deploys staging or
production; only the workflows do (D-055).

## Order (staging and production)

Staging runs steps 1–2 only: Vercel Hobby has no staging environment, so the API and web apps deploy to production
alone and PR previews stand in for them on staging (D-230); the run says so in a notice.

1. **Migrations** (`supabase db push` with the environment's project ref). Migrations are backward compatible with
   the previous API and the two latest mobile releases (expand → migrate → contract).
2. **Edge functions** (`supabase functions deploy webhook-ingest auth-send-email`) and changed function secrets.
3. **API** (`vercel deploy --prebuilt --prod` for `veryheard-api` in that environment's scope).
4. **Web apps** (customer, workspace, console).
5. **Smoke test**: `/v1/health`, sign-in page loads, a synthetic customer→company message on staging (production
   only while staging has no apps, D-230).
Vercel Git integration builds **previews** only; branch deployments for `develop`/`main` are disabled in
`vercel.json` so the workflow controls order.

## Release checklist

- [ ] Included PRs merged to `develop` and verified on staging (web, API and the staging app build); while staging
      has no web or API deployment (D-230), verify the web and API changes on their PR previews
- [ ] Migrations reviewed for compatibility with the previous web/API release and the two latest app versions
- [ ] Contract changelog reviewed; no breaking change in `/v1`
- [ ] Release PR lists items; production approval given
- [ ] Smoke test on production: customer signs in, messages a test company, agent creates a case, publishes an
      update, resolves; customer confirms; push received on one Android and one iPhone
- [ ] `pnpm e2e:safari` passes against staging on the Mac: real Safari on the Mac and in the iPhone Simulator
      (D-144)
- [ ] A person checks the customer web app in Safari on a real iPhone: sign in, report an issue with a photo,
      chat, add to Home Screen, receive a notification (D-143)
- [ ] Tag created; SBOM attached; status page note if behaviour changed

## Rollback

Full runbook with targets and the order of levers: `rollback.md` (D-167). In short: flags and kill switches first;
Vercel instant rollback for web and API; redeploy the previous tag for edge functions; fix forward for the
database (no down-migrations); backups only into a new project, never over production for one organisation.
