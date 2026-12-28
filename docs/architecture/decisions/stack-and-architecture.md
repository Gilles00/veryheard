# Decisions: stack and architecture

## Stack (user direction, 2026-11-25)

Gordon chose Django REST framework on Vercel for the API, Supabase for database, auth, realtime, storage,
edge functions and pgvector, Vercel for deployment, Flutter for iOS and Android, Stripe, Google Maps and
Cloudflare, and several AI providers with failover. The rows below turn that direction into rules.
Rows marked **DEFAULT** are proposals in force until Gordon confirms them.

| ID | Decision | Why |
|---|---|---|
| D-110 | **Django REST framework is the business API**, deployed as Vercel Functions (Python runtime, WSGI first; ASGI only where streaming needs it, M0.4 spike). Supersedes D-010. Supabase stays the database (Postgres 17, RLS, `pg_cron`, Queues, Vault, pgvector), the identity provider (Auth), realtime (private Broadcast channels) and file storage. Next.js stays for the three web apps (D-012) | User decision. Python gives first-class SDKs for every AI provider, Stripe and Google Maps; DRF gives a versioned, documented REST contract that web and Flutter share; Supabase keeps database-level enforcement |
| D-111 | **One public API.** Web, Flutter and the widget read and write business data only through `https://api.veryheard.com/v1`. They talk to Supabase directly only for: Auth (sign-in, MFA, session refresh), Realtime (join private channels authorised by RLS on `realtime.messages`) and Storage transfers through signed URLs that the API issues. The Supabase Data API exposes **no** business schema (`app`, `private`); `public` stays empty. Amends D-011 and D-054 | One place for authentication checks, throttling, idempotency, auditing and versioning; a smaller attack surface; the Flutter app gets a typed client instead of hand-written table queries |
| D-112 | **Supabase SQL migrations own the whole database** (`supabase/migrations`, Supabase CLI). Django models over business tables are `managed = False`; Django migrations are disabled for business apps (`MIGRATION_MODULES`), and Django uses no database-backed `auth`, `admin`, `sessions` or `contenttypes` tables. Anything Django itself must store goes in a table created by an SQL migration. A CI check compares Django models with the live schema | Two migration systems on one database drift and fight; RLS, functions, triggers, cron jobs and policies are SQL anyway |
| D-113 | **Commands and request identity.** Every business write is a SQL command function in schema `app` (`security definer`, `set search_path = ''`, one transaction, writes `domain_events`; D-011's rules stand). Django connects through Supavisor (transaction mode) as login role `veryheard_api`, which owns nothing and has no privileges of its own. Each API request runs in one transaction that starts with `set local role authenticated` and `set_config('request.jwt.claims', <verified claims>, true)`, so `auth.uid()`, RLS and the command functions' own checks apply exactly as for a direct client. Reads use Django unmanaged models or SQL views under the same role. System work (webhook processing, jobs) uses role `service_worker` only inside functions decorated `@system_task`, and every such write is audited with actor `system` | RLS stays the single enforcement layer, so a bug in a Django view cannot widen access; system access is explicit and greppable |
| D-114 | **Monorepo** (amends D-012): `apps/api` (Django), `apps/customer`, `apps/workspace`, `apps/console` (Next.js), `apps/mobile` (Flutter), `packages/ui`, `packages/core`, `packages/api-client` (generated TypeScript), `apps/mobile/packages/api_client` (generated Dart), `supabase/`, `scripts/`, `docs/`. pnpm workspaces + Turborepo for JS; uv for Python; Flutter's own tooling. Flutter in this repository is **DEFAULT** (Q-036); **confirmed by D-141** | Contracts, codegen, CI and agents see the whole system in one place; parity is checked in one PR |
| D-115 | (Extended by D-199: idempotency inside the request transaction; extended by D-205: two protocol error codes.) **Contract-first HTTP API.** `docs/contracts/http/openapi.yaml` (OpenAPI 3.1, split into `paths/` and `components/`) is the source of truth. Django implements it; CI generates the schema from code (`drf-spectacular`) and fails on any difference; `oasdiff` fails on breaking changes against `develop`; TypeScript and Dart clients are generated from the contract, never edited. URL versioning `/v1`; additive changes only within a version. Errors use `application/problem+json` (RFC 9457) with a stable `code`; creates take an `Idempotency-Key` header (or `client_id` body field, D-020); lists use cursor pagination | Mobile apps stay installed for months (D-060); generated clients remove a whole class of web/Flutter drift |
| D-116 | **Jobs and events** (amends D-021). SQL-only timers stay in Postgres: `pg_cron` runs `private.run_escalations`, auto-close, timer recompute, retention and rollups. Commands write `domain_events`; a trigger copies each into Supabase Queues (pgmq). Consumers are **Django job endpoints** (`POST /internal/jobs/<queue>`) called every minute by `pg_cron` + `pg_net` with an HMAC-signed, timestamped request (Vercel Cron calls the same endpoints every 5 minutes as a safety net). Each consumer reads a batch, is idempotent per message, retries with back-off and dead-letters after N tries. **Edge functions (Deno) are limited to**: Supabase Auth hooks (send-email), inbound webhook ingestion (`webhook-ingest`: verify signature, insert into `private.provider_inbox`, enqueue, 200 within 1 s) and storage triggers | Keeps provider integrations in one language (Python) and one set of secrets, while ingestion stays next to the database and keeps working if the API is down |
| D-119 | **Google Maps Platform**: Places API (New) for address autocomplete, business lookup assistance and place details; Geocoding; Maps JavaScript API, `google_maps_flutter` and Static Maps for display. Calls that need a server key go through Django. Keys per platform with restrictions (Android package + SHA-1, iOS bundle, web referrers, server key API-restricted), quotas and budget alerts. Caching follows Google's terms: store `place_id` (and coordinates for at most 30 days); a phone or website from Places is shown live with attribution and becomes a stored contact point only after independent confirmation (customer, claim or verification). The device's location is sent only with a search and never stored (D-095). Rules: `docs/features/maps-and-location/README.md` | User decision; Places is the most reliable business data source in most markets; terms and privacy must be designed in |
| D-120 | **Cloudflare**: registrar and DNS for `veryheard.com` with DNSSEC and CAA; records for Vercel hosts are **DNS-only** (Vercel advises against a proxy in front of it; Vercel Firewall protects those hosts); **Turnstile** is the bot check everywhere (Supabase Auth CAPTCHA, anonymous sessions D-087, widget guests, claim pages, public forms, verified again server-side by Django); **Cloudflare Access** (Zero Trust) in front of `console.veryheard.com`, proxied by exception **DEFAULT**; **R2** for encrypted off-platform backups (database dumps and storage objects, object lock); **Email Routing** for role addresses (`security@`, `privacy@`, `support@`); SPF, DKIM, DMARC (`p=reject` after monitoring) and MTA-STS | User decision; each Cloudflare product is used where it does not fight Vercel's own edge protection |
| D-125 | **Amended by D-194** (region `eu-west-1` and `dub1`). **Regions**: one region at launch. Supabase projects are in `eu-west-3` (D-059, D-061); the Django API and Next.js server functions run in Vercel region `cdg1` (Paris) next to the database. `organisations.data_region` exists from M1 (value `eu`) so per-region hosting can be added later (Q-034) | Latency between API and database dominates; EU hosting suits the GDPR for a global launch |
| D-194 | **Region is Ireland** (user, 2026-12-06; amends D-125, D-059, D-061). `veryheard-dev` and `veryheard-staging` were created in Supabase `eu-west-1` (Ireland), and `veryheard-prod` goes there too. The Django API and Next.js server functions run in Vercel region `dub1` (Dublin) next to the database. Still one EU region at launch; `organisations.data_region` stays `eu` (Q-034) | The projects already exist there; Ireland is EU hosting for the GDPR like Paris, and a little closer to the US and UK launch markets (Q-032) |
| D-126 | **Baseline versions** (checked 2026-11-25): Python 3.14, Django 6.1 (move to 6.2 LTS after its April 2027 release), DRF 3.18, Node.js 26 LTS, pnpm 12, Next.js 16, React 19, TypeScript 7, Flutter 3.50 / Dart 3.14, Postgres 17, uv. Exact pins and the update policy: `docs/architecture/stack-and-versions.md` | Start on supported, current releases with long support windows |
| D-133 | **Embeddings and pgvector**: one active embedding model per index version; the dimension is fixed per version (`halfvec`, HNSW, cosine). Changing model = new version, dual-write, backfill, cut over, drop old. Queries never compare vectors from different models; when the embedding provider is down, writes queue and searches fall back to Postgres full-text. Vector rows carry `org_id` and `layer` and are protected by RLS like their sources (D-122) | Embeddings from different models are not comparable, so cross-provider failover cannot work at query time |
| D-141 | **The Flutter app lives in this repository** (user, 2026-11-25; answers Q-036): `apps/mobile` in the monorepo (D-114). The agents build it and the Flutter developer reviews mobile PRs (the default, unchanged) | The generated Dart client, design tokens and contract checks change in the same PR as the API |
| D-182 | **Amended by D-235** (the organisation is `loomatic-systems`; the agent sets it up). **Error monitoring: Sentry with its US data storage location** (user, 2026-12-05; answers Q-039). One Sentry organisation created with the United States data storage location (Sentry stores it in Iowa, USA, and cannot move an organisation to another region later), one project per app: the Django API, the three web apps and the edge functions (the Flutter app joins in M25.1). DSNs use the US ingest host (`o<id>.ingest.us.sentry.io`). The rest of the Q-039 default stays: `send_default_pii` off and the before-send scrubbers (AGENTS.md rule 9), session replay off **DEFAULT**, source maps and symbols uploaded from CI only. Sentry is a US sub-processor: scrubbed error data leaves the EU region of D-125, so the sub-processor list, the DPA and the records of processing name it with its transfer mechanism (Q-016) | User decision. Error events carry no personal data by design, and every business record stays in the EU region (D-125) |
| D-183 | **Email: Brevo sends, Cloudflare Email Routing receives** (user, 2026-12-05; answers Q-040; extends D-120). **Brevo** (Brevo France SAS; data hosted in the EU) sends every email Veryheard sends: Supabase Auth emails (sign-in codes, email confirmation, password-reset and magic links) through the Send Email Hook → `auth-send-email` → Brevo's transactional API, and Django's emails (invitations, two-step and recovery codes, security notices, notifications from M6, outreach emails to businesses where D-127 allows them) through `integrations/email` → the same API. Each cloud environment (dev, staging, production) has its own API key; local runs and CI use the Supabase stack's mail catcher. Sending domain `mail.veryheard.com`, authenticated in Brevo (its verification and DKIM records in Cloudflare DNS; DMARC as in D-120); transactional sending only, no marketing lists; our emails carry no tracking pixels or rewritten links, and Brevo's own open and click tracking is turned off as far as Brevo allows (the runbook records what it allows). Bounces, blocks and spam complaints come back on a Brevo transactional webhook to `webhook-ingest/email`. **Brevo signs no webhooks**, so that route accepts a request only with the bearer token configured on the webhook (a function secret, compared in constant time) and, where the function can see the caller's address, from Brevo's published IP ranges; events are idempotent by message id and event. This replaces the signature check for this one provider (AGENTS.md › Security and privacy). **Cloudflare Email Routing** receives mail for the role addresses of `veryheard.com` (`security@`, `privacy@`, `support@`; D-120) and forwards it; replies to Veryheard's emails go to `support@` **DEFAULT**. The inbound email channel for companies (M18) is not decided by this. Email on staging and production starts once Gordon has created the Brevo account and authenticated the domain (P0.5) | User decision. Brevo keeps its data in the EU, next to Veryheard's own hosting (D-125); Cloudflare already runs the domain and the role addresses (D-120) |
| D-202 | **M0.4 API setup and spike method** (user, 2026-12-06; amends `docs/delivery/runbooks/vercel.md` and the tests of *M0 spike results*). (1) Vercel previews of the API read `veryheard-dev` until M0.10 turns on staging deploys, then `veryheard-staging`. (2) Vercel deploys a Django project as one function, so `maxDuration` cannot differ per route: the API gets 60 s in M0 (a job call does at most 60 s of work); the AI turn stream (M8) gets its own entrypoint or a longer limit, decided with spike (c)'s result. (3) Spike (d)'s load test is `apps/api/tests/spikes/latency.py` (httpx; k6 is not installed on the Mac). Spikes (c) and (d) are timed at the API (`Server-Timing` and the Vercel logs) and from Gordon's Mac; no client in Europe or on the US East coast is used, and each result says so. (4) Spike (b) step 5 on `veryheard-dev` reads per-user rows from the idempotency store (keyed by `private.uid()`): dev has no table of per-user rows and only migrations change the schema; the probe-table RLS test runs in CI on the local stack through the same pool code. (5) The rate-limit subject secret of D-199 point 3 is `RATE_LIMIT_SUBJECT_PEPPER`; rotating it starts every count again. (6) `GET /v1/health` runs as `anon` with throttle scope `public_ip`; `queues` reports whether pgmq is installed until the first queue exists. (7) The D-128 session check is a helper in `core/auth.py` with an injected checker; M1.4 wires it to the sessions function. (8) `GET /internal/jobs/{queue}` (Vercel Cron) comes with the first real consumer | Gordon accepted these proposals at the start of M0.4. (1) staging gets its schema only when M0.10 deploys; (2) Vercel's Django support builds a single function; (3) and (4) use what exists, with no new tool or schema; (5)–(8) keep M0 to what the work item needs |
| D-205 | **Two protocol error codes** (user, 2026-12-06; extends D-115). `BAD_REQUEST` answers a request that fails before any business rule: malformed JSON (400), a body that is not JSON (415) or a body over 1 MB (413). `METHOD_NOT_ALLOWED` (405, with `Allow`) answers a method the path does not support. Every operation may return them, so they are not listed per operation. Additive within `/v1` (`ErrorCode` is extensible); clients show their generic error copy | The contract had no code for these, and reusing `VALIDATION_FAILED` or `NOT_FOUND` would mislead whoever reads a log or a client error |
| D-216 | **Web env: the API origin and the public allow-list** (user, 2026-12-13; amends `environments-and-config.md` §3–4). (1) `API_BASE_URL` is the API's origin with no path (`https://api.veryheard.com`), because the contract's paths carry `/v1` and `@veryheard/api-client` adds them; the env schema refuses a value with a path, query or fragment. (2) The only `NEXT_PUBLIC_*` names are `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY`, `NEXT_PUBLIC_SENTRY_DSN`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` and `NEXT_PUBLIC_VAPID_PUBLIC_KEY`; `packages/core/env` refuses any other at start-up and in a public schema. `API_BASE_URL` stays server-only until a browser needs it. (3) The two type families come from Fontsource on npm (`@fontsource-variable/*`, OFL), loaded by `next/font/local` (M0.6b) | One meaning of base URL for every client; a secret cannot be given a public name by mistake; fonts are pinned and checked like every other dependency |
| D-217 | **No agent files generated by Next.js** (user, 2026-12-14; applies D-212). Each web app's `next.config.ts` sets `agentRules: false` and `experimental.agentUpgrade: false`, so `next dev` writes no `AGENTS.md` into `apps/*` and gives agents no upgrade reminders. Agents take instructions only from the repository's `AGENTS.md`; they still read the installed Next docs in `node_modules/next/dist/docs` (AGENTS.md §7), and upgrades follow Dependabot and `docs/delivery/runbooks/dependency-updates.md` | One source of agent instructions, reviewed like code; a tool update cannot add instructions for agents by itself |
| D-218 | **Web licence exceptions; no sharp** (user, 2026-12-14; extends D-203). Allowed by name in `ci.yml`'s `allow-dependencies-licenses`: `@fontsource-variable/bricolage-grotesque` and `@fontsource-variable/work-sans` (OFL-1.1, the brand fonts, D-216) and `caniuse-lite` (CC-BY-4.0, browser data that `next` requires). `sharp`, an optional dependency of `next` whose libvips is LGPL-3.0-or-later, is never installed (`ignoredOptionalDependencies` in `pnpm-workspace.yaml`): the apps don't use Next's own image optimisation, and Vercel optimises images itself | Each licence outside the allow-list stays a named, recorded choice; no LGPL code ships in the web apps |
| D-219 | **M0.6 merged without CI** (user, 2026-12-14; one-time exception to AGENTS.md §4 *ci-ok is green*). The GitHub Actions minutes were used up, so #25, #26, #27 and #28 merged with no CI run. Instead, #28's CI steps ran locally at `72b5ebb` (install, lint, typecheck, tests, build, the Chrome smoke set, JS licences, PR hygiene: all pass; comment on #28); WebKit, markdownlint, lychee, gitleaks, osv-scanner, zizmor, CodeQL and the guard tests did not run. The first CI run on `develop` once minutes return must be green; anything it finds is fixed before other work. Not a precedent: later PRs need `ci-ok` | The work moves on; what was and was not checked is on record, and the missing checks run at the first chance |
| D-220 | **Repository public for now** (user, 2026-12-14). The GitHub Actions minutes for private repositories ran out (D-219), so Gordon made the repository public and CI runs free; #30 and the D-219 check on `develop` ran that way. Everything in the repository, `docs/` included, is public while this holds; Gordon would rather `docs/` were private, so this is temporary and he decides when it changes. Nothing secret or personal may be committed in any case (AGENTS.md › Secrets). Going private again brings back the minutes limit (wait for the reset, a paid plan, or a self-hosted runner, which is a CI change needing his written approval, D-213) | CI must run (`ci-ok`, D-219 not a precedent) and the free private allowance could not cover it |
| D-222 | **Amended by D-225** (`vercel.json` per web app and builds skipped when nothing changed). **The three web Vercel projects before M0.10** (user, 2026-12-23; brings part of M0.10 step 3 forward; amends `docs/delivery/runbooks/vercel.md`). (1) `veryheard-customer`, `veryheard-workspace` and `veryheard-console` exist in the `airmes-projects` team, set up per `vercel.md`: Next.js, root directory `apps/<app>`, Git `Gilles00/veryheard`, `dub1`, Fluid compute, Node 26.x, system environment variables not exposed, Vercel Authentication on previews and production deployment URLs. (2) Until M0.10 gives each web app a `vercel.json` with `git.deploymentEnabled`, an Ignore Build Step command skips Git builds of `main` and `develop`, which the workflows deploy. (3) Preview variables: `veryheard-dev`'s URL and publishable key (as D-202 does for the API) and `API_BASE_URL=https://api.staging.veryheard.com` (**DEFAULT**), which answers from M0.10; staging and production values come with those Supabase projects. (4) Vercel makes a new project's first deployment Production whatever its branch, so each project's first Git build (from `feat/m0-route-guards`, with no Production variables) stays as its Production deployment and later pushes build as Preview; until M0.10's `deploy.yml` replaces it, Deployment Protection covers all deployments, production URLs included | M0.6d needs somewhere to run the apps' previews; set up per the runbook, M0.10 only adds domains, the `staging` environment and the deploy workflow; a placeholder Production behind Vercel login beats a public error page |
| D-225 | **Amended by D-229** (no previous SHA: compare with `develop`). **Vercel builds a push only for the projects it changed** (user, 2026-12-23; amends D-222 (2), brings part of M0.10 step 3 forward as M0.10a). Each Vercel project runs `scripts/vercel-ignore-build.sh` as the `ignoreCommand` of its `vercel.json`: a push builds a project only when it changed something that project is built from since its last successful deployment on that branch (`VERCEL_GIT_PREVIOUS_SHA`); a web app skips only when every changed file is on a list of paths that cannot affect it, and builds on anything else or any doubt; the API builds only for changes under `apps/api/`. The three web apps get their `vercel.json` now, with `git.deploymentEnabled` off for `main` and `develop`, in place of the dashboard Ignore Build Step command. Per-PR previews stay; the agents keep pushing after every step (D-212) | On 2026-12-23, 33 branch pushes built all four projects each time (about 132 deployments), over the free plan's 100 a day, so #45's web previews failed; docs-only pushes and web-only changes rebuilt every project |
| D-229 | **Without a previous deployment SHA, the ignore-build script compares the branch with `develop`** (user, 2026-12-24; amends D-225; raised by #51's previews). Vercel gives `VERCEL_GIT_PREVIOUS_SHA` only to projects that expose system environment variables, which the web projects never do (D-216), so `scripts/vercel-ignore-build.sh` built them on every push. When the variable is empty (those projects, and any branch's first deployment), the script fetches `develop`'s tip from `https://github.com/Gilles00/veryheard.git` (Vercel's clone has no `origin`, and those projects get no repository variables; `--depth=1`, no prompts, git's output hidden) and lists the files that differ between it and `HEAD`; the same skip lists apply. A two-dot diff, so what `develop` gained after the branch started counts too (more builds, never fewer). A branch that touched a web app's inputs builds that app on every push; one that did not skips it from its first push. A failed fetch (as when the repository is private again, D-220), or a branch equal to `develop`, builds. Rejected: `HEAD^..HEAD` (a push of several commits would be judged by its last one) and exposing system variables (reverses part of D-216) | The web apps built every push even after the dashboard command was cleared; their logs read "no earlier deployment" |
| D-230 | **Staging deploys the database and edge functions only; the Vercel apps are not deployed to staging for now** (user, 2026-12-25; M0.10). Vercel stays on Hobby, which has no custom `staging` environment, so `deploy.yml`'s `vercel` job and smoke test skip `staging` with a notice and deploy only `production`; a merge to `develop` still applies migrations and deploys edge functions to `veryheard-staging`. PR previews (Preview environment, staging database values) stand in for the staging web apps and API until a later decision. Rejected for now: four Git-less `*-staging` Vercel projects deployed as their own production (four more projects to keep), and Preview deployments aliased to the staging domains (Standard Deployment Protection puts those domains behind Vercel sign-in, so the smoke test and the staging app could not reach the API) | Custom environments need Vercel Pro, which Gordon does not plan to buy now |
| D-231 | **`webhook-ingest` reaches Postgres with its own login role `veryheard_ingest`** (user, 2026-12-25; M0.8; extends D-116 and D-198). The Data API is off (D-111), so the edge function connects to the database directly through the pooler. `veryheard_ingest` is a `login noinherit` role that belongs to no role and holds only `usage` on schema `private` and `execute` on `private.ingest_provider_event`; its password is set per environment by Gordon with `pnpm db:role-password veryheard_ingest` (D-198), and its connection string is the function secret `INGEST_DATABASE_URL`, set by `deploy.yml` from the GitHub Environment. The `veryheard_` prefix only keeps our login roles apart from Supabase's own roles. Rejected: the auto-provided `SUPABASE_DB_URL` with `set role` (the function would hold the `postgres` password) and reusing `veryheard_api` (the edge functions could become `anon`, `authenticated` or `service_worker`) | Least privilege: a leaked secret can only insert provider events, which are deduplicated and parsed later by `jobs.inbox` |
| D-232 | **The first auth email is a plain-text code email** (user, 2026-12-28; M0.8; extends D-183, answers rule 13 for it). `auth-send-email` sends only code emails until the item that needs another kind: `signup`, `email`, `magiclink` and `reauthentication` send the 6-digit code to the user's address; `email_change` sends each address its own code; every other `email_action_type` (magic links and password reset in M1.4, invites in M1.5, change notices later) is refused with an error. The email is text only: no HTML, images or links, so nothing can track it. Subject "Your Veryheard code" (the code stays out of the subject, so lock screens and inbox lists do not show it); body "Your code is 123456. Enter it in Veryheard to continue. If you didn't ask for this code, you can ignore this email; someone may have typed your address by mistake.", signed "Veryheard"; English only (Q-009); no expiry is stated until M1.3c sets one (D-018). Sender `Veryheard <no-reply@mail.veryheard.com>`, replies to `support@veryheard.com`. The branded HTML email is designed in Figma first and built with M1.3 | User decision. M0.8 only needs the hook and a provider stub; a text email needs no design, and copy for features not built yet would be written blind |
| D-233 | **M0.9 in three items; the edge functions' own Sentry sender; Sentry Uptime on production hosts** (user, 2026-12-28; M0.9; extends D-182). (1) M0.9 is split by D-213 into M0.9a (Sentry in the three web apps), M0.9b (Sentry in the edge functions and the shared log conventions) and M0.9c (uptime checks, Vercel Firewall baseline, `security.txt`, Cloudflare runbook). (2) The edge functions send errors through a small sender in `supabase/functions/_shared/` that posts one scrubbed envelope to the DSN's US ingest host; no Sentry SDK is added there. (3) Uptime checks run as Sentry Uptime monitors, so no new sub-processor joins; Gordon creates them, and alerts go to him by email until Q-041 is answered (M14.4). (4) While D-230 keeps the Vercel apps off staging, the checks cover the production hosts and `https://api.veryheard.com/v1/health`; staging checks join when staging runs the apps. (5) The code is built with every DSN unset (Sentry off); the check that test events arrive waits until Gordon creates the US organisation and sets the DSNs | User decisions. The sender keeps every byte that leaves the edge runtime in our code and adds no dependency (as Standard Webhooks did in M0.8); Sentry Uptime reuses an approved processor; staging has no web hosts to check |
| D-234 | **Sentry's CLI is allowed by name despite its FSL licence** (user, 2026-12-28; M0.9a; extends D-203). `@sentry/nextjs` always installs `sentry` (Sentry's CLI, from `getsentry/toolkit`), which its build plugin uses to upload source maps from CI. Its licence, FSL-1.1-Apache-2.0, is source-available (use is allowed except in a product that competes with Sentry; each version becomes Apache-2.0 after two years) and is not on the CI allow-list. `pkg:npm/sentry` joins `allow-dependencies-licenses` in `ci.yml` by name; the licence itself stays off the allow-list, so any other FSL package still fails the check | Gordon: it runs only at build time, Veryheard does not compete with Sentry, and the alternative (the React and Node SDKs without the Next.js package) loses the source map upload for much more code |
| D-235 | **Veryheard's Sentry projects live in the `loomatic-systems` organisation, set up by the agent** (user, 2026-12-28; amends D-182 and D-233 point 5). Gordon's existing Sentry organisation Loomatic Systems (`loomatic-systems`) is used instead of a new one; its region is the US (`regionUrl` `https://us.sentry.io`, checked 2026-12-28), so D-182's location holds. The agent, signed in through Sentry's CLI with Gordon's handoff, created the projects `veryheard-api` (Django), `veryheard-customer`, `veryheard-workspace`, `veryheard-console` (Next.js) and `veryheard-functions` (Deno) in the team `loomatic-systems`, turned on server-side data scrubbing (defaults and the API's sensitive keys) and *Prevent storing of IP addresses* in each, and set the DSNs in each Vercel project's Production environment (`NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_DSN_API`). Secrets stay Gordon's: he creates the source-map token (`SENTRY_AUTH_TOKEN`, an organisation token) and sets it and `SENTRY_ORG=loomatic-systems` in the GitHub Environment `production`. Sentry's onboarding progress reports are not sent. Sentry's agent setup guide's defaults (tracing, logs, Session Replay) are not adopted: errors only, as D-182 and observability.md say | Gordon's choice: one organisation he already owns, with no other members or projects; the region check keeps the D-182 guarantee |

## Foundation decisions

| ID | Decision | Why |
|---|---|---|
| D-010 | **Superseded by D-110 (2026-11-25).** **Keep TypeScript, Next.js and Supabase** (Postgres, Auth, Storage, Realtime, Edge Functions, Queues, `pg_cron`, Vault) instead of the blueprint's Django + DRF + Redis/Celery. Revisit only if background work outgrows Queues and edge functions; then add a worker service, not a rewrite | Environments, CI, the guard script and the Claude Code workflow already exist; the Flutter developer uses `supabase_flutter`; RLS plus RPCs give the database-level enforcement the blueprint asks for (§8.2, §10.2); one language for one builder. The blueprint itself says its architecture is a recommendation (§10.1) |
| D-011 | **Amended by D-111, D-112, D-113:** rules stay in SQL command functions, now in schema `app`, reached only through the Django API. Modular monolith in Postgres. Business rules live in `security definer` RPCs, one transaction each. Schema `public` holds only what clients may use (tables with RLS, views, RPCs); schema `private` holds helpers, job bookkeeping and webhook inboxes and is **not exposed** through the Data API | One place for rules; smaller attack surface |
| D-012 | **Amended by D-114.** pnpm monorepo: `apps/customer`, `apps/workspace` (company and BPO), `apps/console` (platform), `packages/ui`, `packages/core`, `supabase/`. Each app is its own Vercel project and domain | Consumers never download workspace code; the console can be locked down on its own domain; separate PWA manifests |
| D-013 | Tenancy: every tenant-owned row has `org_id not null`; child tables reference parents with **composite foreign keys** `(org_id, id)` so a row can never point into another tenant; RLS on every table through the helpers in `docs/contracts/data/README.md`; a cross-tenant pgTAP test for every new table | Blueprint §10.2; the main risk of a multi-tenant product |
| D-015 | Cases have a **fixed set of system states** (`docs/features/cases/README.md` §2). Companies define **workflow stages** that map onto those states. A published workflow version is immutable; each case records its version | Blueprint §5.3 A05, §9.1; SLA and the customer's progress bar need stable states, companies need their own steps |
| D-016 | One accountable owner per case; any number of task assignees and contributors | Blueprint principle 2 |
| D-017 | SLA: three clocks (first response, next update, resolution) counted in the business calendar of the case's SLA policy. Reassignment never resets a clock. Only `waiting_customer` may pause, and only when the policy allows it | Blueprint §9.4 |
| D-018 | Customers see an ETA only when it is deterministic: the SLA policy marks the resolution target as a customer promise, or an agent sets it with a reason. No statistical ETA until there is calibrated history | Blueprint principle 7, §9.4 |
| D-019 | The escalation engine: `pg_cron` every minute calls `private.run_escalations(p_now)`, idempotent, working minutes from business calendars, levels with targets, history never reset | Timers run next to the data and are tested in SQL; blueprint §9.3 |
| D-021 | **Amended by D-116:** queue consumers are Django job endpoints. Outbox pattern: RPCs write `domain_events` in the same transaction; notifications, outbound channel sends and webhooks consume them through Supabase Queues. Inbound webhooks land in `private.channel_inbox` with a unique provider event id before processing | Blueprint §10.1 async row, §10.2 rule 24 |
| D-024 | Money: `amount_minor bigint` plus `currency char(3)` (ISO 4217). UGX has no minor unit, USD has 2 | Multi-currency plans and markets |
| D-025 | Time: `timestamptz` in UTC. Workspace screens show the organisation's timezone; the customer app shows the device's timezone; SLA maths uses the calendar's timezone | Customers and companies can be in different zones |
| D-026 | Phones stored E.164 (amended by D-095: customers' phones are not collected; this applies to businesses, company contacts and staff); displayed in national format for the user's or organisation's country (libphonenumber on web and Flutter) | More than one market |
| D-031 | English first. Every UI string sits in message catalogues from day one (web: a message-catalogue library chosen in M0; Flutter: ARB + `gen-l10n`). Languages: Q-009 | Cheap now, expensive later |
| D-059 | **Amended by D-194** (`eu-west-1`). Vercel Functions run in the matching region (D-125). Supabase projects are created in `eu-west-3` (D-061). Whether it suits real customer data is Q-017 | EU hosting suits the GDPR; one region keeps latency predictable |
| D-060 | The backend stays compatible with the **two latest released mobile app versions**. `app_config` holds the minimum supported version per platform; older apps show the force-update screen (C08) | Store releases are slow and users update late |
| D-061 | **Amended by D-194** (`eu-west-1`). **Fresh start** (user, 2026-11-25). Veryheard has its own GitHub repository, `Gilles00/veryheard`, created empty, and its own new Supabase projects `veryheard-dev`, `veryheard-staging` and `veryheard-prod` in `eu-west-3` (D-125, D-139). The documentation is the repository's first commit and migrations start from an empty history. No code, schema, data, users or settings come from any other project, and no other project is changed | A clean start: one name, one history, nothing to remove first |

## M0 spike results (outputs of M0)

These four checks prove the stack choices of D-110, D-113 and D-125 on the real services. They are **outputs of M0,
not prerequisites**: nothing waits for them to start. The PR named in *Recorded by* runs the test and fills in
*Result*, *What works* and *Fallback taken*. When a primary path fails, that same PR applies the fallback below,
marks it here and says so in its description; Gordon approves it by merging. Only a fallback that changes D-110,
D-113 or D-125 also gets a new decision row. Each fallback is **DEFAULT** until Gordon confirms it.

Status on 2026-12-13 (M0.4): **all four ran.** (a) and (b) pass. (c) passes for the stream itself, and records that a
client closing the stream does not stop the server on Vercel. (d) passes for warm reads, and records a cold start of
about 4 s from a client, most of it outside the app's timer, with the cause to be measured in M1.3. See each row. No
fallback was taken. The runs used the `spike/m0-api` branch's Vercel previews in `dub1`
(the spike endpoints are in that branch's commits `470d7f5` to `344cd5b`; `344cd5b` is the ASGI try of (c)), reading `veryheard-dev` (D-202), measured from Gordon's Mac (no
client in Europe or on the US East coast, D-202 point 3); this Mac's provider DNS refuses `vercel.app`, so the scripts
resolve the preview through public DNS-over-HTTPS (Gordon, 2026-12-07). Scripts: `apps/api/tests/spikes/`.

Spike endpoints (`/v1/_spike/*`) live only on a spike branch deployed to a Vercel preview; they are never merged, so
the drift check and the contract stay clean.

### (a) Role grants on Supabase

- **Question**: can the migration, running as `postgres` on Supabase, make `veryheard_api` a member of
  `authenticated`, `anon` and `service_worker`, so the API owns nothing and acts only after `set local role`?
- **Test** (M0.2 migration and `supabase/tests/000_roles.test.sql`; M0.4 repeats 2–3 through the API):
  1. `grant authenticated, anon, service_worker to veryheard_api with inherit false, set true` succeeds on the local
     stack and on `veryheard-dev`.
  2. As `veryheard_api` without `set role`: `select` and `insert` on any table in `app`, `private` and `audit` are
     refused; `pg_has_role('veryheard_api', 'authenticated', 'USAGE')` is false and `… 'MEMBER'` is true.
  3. `set local role authenticated` and `set local role anon` succeed; `set local role service_role` and
     `set local role postgres` are refused.
  4. Record `select version()` and, from `pg_auth_members`, the grantor and the `admin_option`, `inherit_option` and
     `set_option` values of the three grants.
- **Pass bar**: 1–3 hold on local and dev.
- **Fallback (DEFAULT)**: our own NOLOGIN roles stand in for Supabase's. The migration creates `veryheard_user` and
  `veryheard_anon`, runs `grant veryheard_user to authenticated` and `grant veryheard_anon to anon` (this needs admin
  rights only on the roles the migration created), and `grant veryheard_user, veryheard_anon, service_worker to
  veryheard_api with inherit false, set true`. Django runs `set local role veryheard_user` (or `veryheard_anon`);
  table grants and RLS policies name `veryheard_user` / `veryheard_anon`, so Supabase's own roles (used by Realtime
  authorisation) keep the same access as members. `auth.uid()` and `auth.jwt()` read `request.jwt.claims` and work
  unchanged; `tests.as_user` switches to the new role. Prove it with the same tests 2–3 plus a Realtime join test.
  If this fails too, stop and ask Gordon: connecting the API as `postgres` or `service_role` is never acceptable.
- **Recorded by**: M0.2 (the grants), M0.4 (through the API).
- **Result**: **Pass** on 2026-12-06 (M0.2, PR #9), on the local stack in CI and on `veryheard-dev`, both
  `PostgreSQL 17.12` (CI: x86_64; dev: aarch64). The migration runs as `postgres`, and test 1 succeeds on both.
  Test 4 shows the three grants (`anon`, `authenticated`, `service_worker`) recorded identically on both:
  grantor `postgres`, `admin_option` false, `inherit_option` false, `set_option` true. Tests 2–3, from
  `000_roles.test.sql` in CI and read-only catalog queries on dev:
  - `pg_has_role('veryheard_api', 'authenticated', …)` is true for `MEMBER` and false for `USAGE`.
  - `SET` is true for `authenticated`, `anon` and `service_worker`, and false for `service_role`, `postgres` and
    `authenticator`.
  - Without `set role`, `veryheard_api` has no `select` or `insert` on a table where `authenticated` and `anon` have
    both. That was checked in CI with a probe table in each of `app`, `private` and `audit`; dev has no tables yet.
  - `veryheard_api` owns nothing. `veryheard_api` is LOGIN NOINHERIT, and neither role has superuser, createrole,
    createdb, replication or bypassrls.
  - Before the migration, `postgres` held ADMIN OPTION on `authenticated`, `anon` and `service_role` (grantor
    `supabase_admin`), which is what lets the grant succeed.
- **Through the API (M0.4, 2026-12-07)**: confirmed with the real login, `veryheard_api.<ref>` through the Supavisor
  transaction pooler, on the Vercel preview and from `pnpm api:dev`:
  - Requests run as `authenticated` (`/v1/_spike/whoami`: `current_user` `authenticated`, `auth.uid()` equal to the
    token's `sub`) or `anon` (`/v1/health`, `/v1/public/app-config`).
  - `service_worker` works only from `@system_task` code: a signed `POST /internal/jobs/notify` ran `private.nonce_seen`
    as `service_worker` (200), and the same nonce again was refused (401).
  - Nothing carries over between requests: role and claims are set with `set_config(…, true)` inside each
    transaction, and the CI tests on a direct connection prove the connection is clean after each request (see spike
    (b), steps 3 and 4).
  - The login alone reads nothing, in CI: `tests/test_db_identity.py::test_veryheard_api_alone_can_read_nothing`.
- **What works**: the primary path. `grant authenticated, anon, service_worker to veryheard_api with inherit false,
  set true` from the migration. The API owns nothing and acts only after `set_config('role', …, true)` in each
  transaction (`veryheard/core/db.py`).
- **Fallback taken**: none.

### (b) Tenant identity through the pooled database connection

- **Question**: through Supavisor in transaction mode and Django's psycopg pool, does each request see exactly its
  own caller's role and claims, with nothing left on the server connection for the next request?
- **Test** (`apps/api/tests/spikes/test_pooled_identity.py` against `veryheard-dev`, spike endpoint
  `/v1/_spike/whoami`):
  1. Settings: the transaction pooler (port 6543), psycopg 3 with Django's connection pool, prepared statements off
     (`prepare_threshold = None`), `TIME_ZONE = "UTC"` with `USE_TZ = True` and a UTC server time zone so Django
     sends no session `SET`; a test fails the build if any `SET` without `LOCAL` appears in `apps/api`.
  2. 2,000 requests from two users, interleaved at concurrency 20 over a pool of 2 connections: each request returns
     `auth.uid()`, `current_user` and `current_setting('request.jwt.claims', true)` read inside its transaction.
     Every answer matches its own token.
  3. Between requests, a probe on the same pooled connection sees `current_user = 'veryheard_api'` and empty claims.
  4. A request that fails halfway (an SQL error, then a Python exception) leaves the connection as in 3 and returns
     problem+json.
  5. Two users, two rows: each reads only their own (RLS through the pool). On `veryheard-dev`, which has no table of
     per-user rows, the rows are the idempotency store's (keyed by `private.uid()`); the probe-table RLS test runs in CI
     on the local stack through the same pool code (D-202).
  6. `set local statement_timeout = '5s'` holds: `pg_sleep(6)` is cancelled at 5 s.
- **Pass bar**: zero mismatches in 2; 3–6 hold.
- **Fallback (DEFAULT)**: Supavisor session mode (port 5432) with at most 2 connections per function instance, still
  one transaction per request with `set local`; check the compute's connection limit against Vercel's maximum
  instances and record both numbers. Session-level `SET ROLE` or claims are never used.
- **Recorded by**: M0.4.
- **Result**: **Pass** on 2026-12-07 (`apps/api/tests/spikes/test_pooled_identity.py`, 6 passed, against the spike
  preview, pool `max_size` 2):
  1. `SET` without `LOCAL` appears nowhere in `apps/api` (`tests/test_static_rules.py`); both pooled connections and the
     server's `TimeZone` parameter report `UTC`, so Django sends no `SET TIME ZONE`.
  2. 2,000 requests from `spike-a` and `spike-b`, interleaved at concurrency 20 with a Django pool `max_size` of 2 per
     function instance: **0 mismatches** between `auth.uid()`, the claims' `sub` and the token (32.3 s in all; at the
     Mac p50 303 ms, p95 388 ms). This is the end-to-end evidence through Supavisor.
  3. Before and after, the `pool-state` probe's connections showed `current_user` `veryheard_api`, `role` `none`, empty
     claims, no `5s` timeout and `UTC`. In transaction mode Supavisor hands each transaction whichever server backend is
     free, and the probe records no backend pid or instance id, so it read two backends that are **not** matched to the
     ones that served step 2. It is a sample, not the proof. The proof that nothing carries over is that role, claims
     and timeout are set with `set_config(…, true)` inside each transaction (with no session `SET`, step 1), and the CI
     tests on a direct connection, where the client connection is the backend:
     `tests/test_db_identity.py::test_nothing_is_left_on_the_pooled_connection`,
     `::test_a_failed_request_rolls_back_and_leaves_the_connection_clean` and
     `::test_a_session_level_claim_left_on_a_connection_cannot_change_the_caller`.
  4. An SQL error and a Python error halfway through a request answer problem+json 500 `INTERNAL`; the probe then saw
     the same as in 3, with the same limit, and the CI tests above cover the failed request.
  5. Two users, two rows: under one key and route the idempotency store replays `spike-a`'s own row to `spike-a` and
     gives `spike-b` its own (D-202 point 4); the probe-table RLS test runs in CI on every PR
     (`tests/test_db_identity.py::test_rls_applies_two_users_two_rows`, with 200 interleaved requests there too).
  6. `pg_sleep(6)` answered 503 `UPSTREAM_UNAVAILABLE` after 5.29 s.
- **What works**: the primary path. Supavisor transaction mode (port 6543), Django's psycopg pool with
  `prepare_threshold` `None`, one transaction per request starting with `set_config('role' | 'request.jwt.claims' |
  'statement_timeout', …, true)` bound on the server.
- **Fallback taken**: none.

### (c) Streaming on Vercel, or its fallback

- **Question**: can Django on Vercel (Python runtime, `dub1`) stream Server-Sent Events to browsers without
  buffering, for AI turns (`POST /v1/ai/sessions/{id}/turns`)?
- **Test** (spike endpoint `/v1/_spike/stream`): one `delta` event every 200 ms for 60 s, then `done`. Try WSGI with
  `StreamingHttpResponse` first, then ASGI (D-110). Run 20 times from Gordon's Mac, timed at the client and at the API (no
  client in Europe or on the US East coast, D-202); measure time to first byte, the largest gap between received events, whether the stream completes inside
  the route's `maxDuration`, and whether closing the client stops the server generator within 2 s (server log).
- **Pass bar**: first byte < 1 s (p95); no gap between events > 1 s (no buffering); every run completes.
- **Fallback (DEFAULT)**: `docs/architecture/ai-platform.md` §4: the turn request runs without streaming and the same
  events (`status`, `delta`, `card`, `done`, `error`) go out on the private Realtime topic `ai_session:<id>` while it
  runs; clients accept either.
- **Recorded by**: M0.4.
- **Result**: **Pass** for the stream on 2026-12-07 (`apps/api/tests/spikes/stream.py`, from Gordon's Mac, 20 runs of
  60 s at concurrency 4, WSGI `StreamingHttpResponse`): first byte p50 672 ms, **p95 902 ms**, max 903 ms; largest gap
  between events **697 ms**; **20 of 20** completed (300 events in 60.6–61.0 s, inside a 300 s `maxDuration` on the
  spike branch). A client that closes after 2 s does **not** stop the server: the generator ran its full 60 s and logged
  `spike_stream_done` (Vercel runtime log). The ASGI try (`ASGI_APPLICATION`, an async generator, 8 runs) streamed as
  well (first byte p95 917 ms, largest gap 384 ms, 8 of 8) and did not stop on a client close either: on Vercel the
  function never hears that the client left, under WSGI or ASGI.
- **What works**: SSE from Django under WSGI, no ASGI needed (D-110 stands). For M8's AI turns: a closed client still
  costs the whole turn, so the turn needs its own stop (a cancel the generator checks between events, cancelling the
  provider's stream, and a hard cap), and budgets must count a turn that nobody reads. The single function's
  `maxDuration` is 60 s (D-202 point 2); the AI stream route needs its own entrypoint or a longer limit.
- **Fallback taken**: none (the Realtime fallback is not needed for streaming itself).

### (d) Cold start and p95 latency

- **Question**: does the API in `dub1` meet `docs/architecture/observability.md` §2 (reads p95 < 300 ms at the API),
  and how long is a cold start?
- **Test** (`apps/api/tests/spikes/latency.py`, httpx, against the preview, D-202): `GET /v1/health` (database ping) and the
  spike endpoint `/v1/_spike/whoami` with a test token (a read through the role switch). Cold start: the first
  request after 30 minutes idle, 10 samples, time to first byte at the API and from Gordon's Mac. Warm: p50,
  p95 and p99 at 5 and at 20 requests per second for 5 minutes each. Also record the function's memory setting,
  Fluid compute on or off, bundle size and the ten slowest imports (`python -X importtime`). Writes are measured in
  M1 with `PATCH /v1/me` (no write endpoint exists in M0).
- **Pass bar**: warm reads p95 < 300 ms at the API. Cold start has no fixed bar; above 3 s, the result lists the
  import fixes.
- **Fallback (DEFAULT)**: import heavy SDKs (AI providers, Stripe, Google) lazily and open no connection at import;
  keep Fluid compute on. If p95 still misses the SLO, the result records the gap and a work item; changing the
  region or the runtime is a new decision with Gordon (D-125).
- **Recorded by**: M0.4; writes repeated in M1.3.
- **Result**: **Pass for warm reads; the cold start is above 3 s from a client, for a cause not yet measured.**
  - Warm (`latency.py warm`, `Server-Timing` at the API, 2026-12-07): reads p95 **24–29 ms** for `GET /v1/health` and
    **12–13 ms** for `/v1/_spike/whoami` (a read through the role switch), against the 300 ms bar. The numbers are
    copied from PR #15's description; the raw output was not saved, and p50, p99, the client-side times and which
    request rate gave which figure were not recorded (Gordon, 2026-12-13).
  - Cold start (`latency.py cold`, 2026-12-13), WSGI, as the API ships (D-110): deployment
    `veryheard-5912zqwx3-airmes-projects.vercel.app` of spike commit `3639188`. Two samples, not ten (Gordon,
    2026-12-13), at 16:04 and 16:34 EAT; the second followed 30 minutes without requests from this run, and how long
    the deployment had been idle before the first is not known. Raw output: PR #18's description.
    - The first request, `GET /v1/health`, took **863 ms and 807 ms at the API** and **4,074 ms and 3,654 ms** from
      Gordon's Mac.
    - "At the API" is `Server-Timing`, which the request middleware measures. It covers the first request's own
      work (such as opening the database connection) but **not** starting the instance or importing the app.
    - The next request, the `whoami` read through the role switch, took 24 ms at the API and 524 ms and 275 ms at
      the Mac, so the network path is about 0.25–0.5 s. The cold request's gap between the Mac and the API was
      3.21 s and 2.85 s; without the network, about **2.6–2.7 s** is outside the app's timer, and **its cause was
      not measured** (instance start, the import on Vercel, or both).
  - For comparison only: two samples under ASGI (the branch alias, commit `344cd5b`, the ASGI try of (c)) took
    990 ms and 891 ms at the API, 4,052 ms and 4,588 ms at the Mac; `whoami` 22 ms and 26 ms.
  - Function (`vercel inspect` of the deployment: `λ django (24.05MB) [dub1]`): one function in `dub1`, bundle
    **24.05 MB**; memory **2 GB with 1 vCPU** and Fluid compute **on** (project settings, Gordon, 2026-12-13).
  - Slowest imports (`python -X importtime -c "import veryheard.wsgi"`, which loads Django with the settings). This
    ran on Gordon's Mac with Python 3.14.8 (`uv run python -V`) and dummy settings values, **not on Vercel**.
    - The whole import took **153–158 ms** in three runs.
    - The ten entries with the most cumulative time (one run, nested entries included): `django.core.wsgi` 62 ms,
      `django.core.handlers.wsgi` 58 ms, `veryheard.core.errors` 47 ms, `veryheard.core.logging` 41 ms,
      `django.core.handlers.base` 41 ms, `django.urls` 35 ms, `django.urls.base` 34 ms, `django.http` 33 ms,
      `psycopg_pool` 27 ms, `psycopg_pool.pool` 27 ms.
    - No AI, Stripe or Google SDK is in the dependencies yet.
  - Import fixes, which the pass bar asks for above 3 s: none would recover the gap. The whole import is about
    0.16 s locally, and the largest pieces are Django itself and our error and logging modules (47 ms and 41 ms).
    The gap is either Vercel's instance start or an import much slower on Vercel than on the Mac; measuring which
    comes first.
- **What works**: the primary path for reads. Warm reads are far inside the SLO. The first request after idle takes
  about 4 s from a client; the app accounts for under 1 s of it.
- **Follow-up**: M1.3, which repeats (d) with the first write (`PATCH /v1/me`), also measures where the cold start
  goes. It takes the instance start and the import time from Vercel's runtime logs, or from a timestamp taken when
  `wsgi.py` is imported, and lists import fixes only if the import turns out to be the cause. Heavy SDKs are
  imported lazily as they arrive (the fallback's first step).
- **Fallback taken**: none. The fallback covers a p95 that misses the SLO, and warm reads meet it.
