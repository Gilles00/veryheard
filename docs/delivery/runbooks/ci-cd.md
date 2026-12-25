# CI/CD

Workflows live in `.github/workflows/`. Every third-party Action is pinned to a full commit SHA with its tag in a
comment (D-124); Dependabot updates them. Workflows start with `permissions: {}` and grant per job.

## Workflows

| Workflow | Trigger | Jobs | Notes |
|---|---|---|---|
| `ci.yml` | PR to `develop`/`main`, push to `develop`/`main`, manual | `changes` (path filter) → `docs`, `contracts`, `db`, `functions`, `api`, `web`, `mobile`, `security` → **`ci-ok`** (required check) | Jobs skip cleanly when their area did not change or does not exist yet; `ci-ok` fails if any needed job failed |
| `codeql.yml` | PR, push to `develop`, weekly | CodeQL for JS/TS, Python, Actions | Results kept as the `codeql-<language>` artifact; the job fails on any result above "note" (code scanning on a private repository needs paid GitHub Code Security; switch `upload` back to `always` once it is enabled) |
| `pr-hygiene.yml` | PR opened/edited | Semantic PR title, `Refs:`/item id present, template sections filled | Fast; no checkout of PR code with secrets |
| `deploy.yml` (reusable) | Called by `ci.yml` after `ci-ok` on a push to `develop` (staging) or `main` (production); also manual | `database` (migrations, edge functions, function secrets) → `vercel` (production only, D-230: API first, then the three web apps, Vercel CLI prebuilt) → `smoke` (`/v1/health`) → `release-tag` (production) | Environments `staging` / `production` (production needs approval); every job skips with a notice while its secrets are empty. The deploy jobs in `ci.yml` run on `!cancelled()` and a successful `ci-ok`, since skipped jobs upstream would otherwise skip them. A manual run takes an optional `ref` (a previous release tag, `rollback.md`); with one, migrations are skipped. SBOM attachment added in M14 |
| `nightly.yml` | Schedule (02:30 UTC), manual | E2E journeys on staging (Chrome and Firefox on Linux, WebKit for Safari on a macOS runner; D-142, D-143), live AI evals (spend cap), ZAP baseline, advisors on staging, link check | Opens an issue on failure |
| `backup.yml` | Schedule (03:15 UTC), manual | Logical dump of production + storage sync → encrypted upload to Cloudflare R2 | Environment `backup`; `docs/delivery/runbooks/backups-and-restore.md` |
| `mobile-release.yml` | Manual (`flavor`, `track`) | Build signed Android (AAB) and iOS (IPA), upload to Play internal / TestFlight | Environment `mobile-release`; `docs/delivery/runbooks/mobile-releases.md` |

## `ci.yml` jobs

| Job | Runs when | Steps |
|---|---|---|
| `docs` | `docs/**`, `*.md` | markdownlint, lychee link check (offline for internal links) |
| `contracts` | `docs/contracts/**`, `apps/api/**`, generated clients, and what the check runs (`scripts/contracts-check.mjs`, `redocly.yaml`, the Redocly plugin, `scripts/codegen/`, `package.json`, `pnpm-lock.yaml`, `tsconfig.base.json`, `.nvmrc`, `ci.yml`) | `pnpm contracts:check`: Redocly lint, codegen leaves no change in `packages/api-client`, drift (Django schema vs contract), the PR's target branch's contract (`develop`, or `main` for hotfix and release PRs; `develop` on pushes, D-214) bundled to `build/openapi-base.json`; then `oasdiff/oasdiff-action` fails on any `ERR` breaking change, with `review: false` and no token so neither spec leaves CI (M0.5c; D-196 ended) |
| `db` | `supabase/**` | `supabase start`, `supabase db reset`, `supabase test db` (pgTAP), `supabase db lint`, advisors |
| `functions` | `supabase/functions/**` | `deno fmt --check`, `deno lint`, `deno check`, `deno test` |
| `api` | `apps/api/**`, `supabase/**` | `uv sync --locked`, ruff, mypy, bandit, pip-audit, `supabase start` + migrations, pytest (authz matrix, contract conformance, schemathesis), AI evals on fixtures when `ai/**` changed |
| `web` | `apps/customer/**`, `apps/workspace/**`, `apps/console/**`, `packages/**`, root JS tooling files, `scripts/**`, `.github/deploy-tools/**`, `docs/design/foundations/tokens.md` (checked against `tokens.json`) | `pnpm install --frozen-lockfile`, lint, typecheck, Vitest and the `scripts/*.test.mjs` checks, build, Playwright smoke in the runner's Chrome and in WebKit for Safari once `e2e:smoke` exists (M0.6; D-142, D-143) |
| `mobile` | `apps/mobile/**` | `flutter pub get --enforce-lockfile`, `dart format --set-exit-if-changed`, `flutter analyze`, `flutter test` |
| `security` | always | gitleaks (a false positive is allowlisted only by its exact fingerprint in `.gitleaksignore`, with the reason and Gordon's approval in the PR), JS licence check against the allow-list when dependencies change (`scripts/check-licences.mjs`, D-192), dependency review on PRs only when the variable `DEPENDENCY_REVIEW` is `on` (needs paid Code Security), osv-scanner on all lockfiles, zizmor (workflows) |

## Fixing a red build

1. Read the failing job's log; reproduce locally with the same command.
2. Never disable a check, lower a threshold, add `continue-on-error` or skip tests to get green; ask Gordon.
3. Flaky test → fix the cause (time injection, ordering) in the same PR or open a `fix:` PR first.

## Secrets used by CI

The checks in `ci.yml` use only `GITLEAKS_LICENSE` (forks and agents can run them safely). Deploy secrets live in GitHub Environments
(`docs/architecture/environments-and-config.md` §4). `ci.yml` forwards them by name to `deploy.yml` only, never with
`secrets: inherit` (zizmor `secrets-inherit`), and each deploy job reads its environment's value.

A new deploy secret is a three-place change: declare it in `deploy.yml` under `on.workflow_call.secrets` and pass it
in both `deploy-staging` and `deploy-production` in `ci.yml`. A secret set only in the Environment reaches
`deploy.yml` as an empty string, and the *Set edge function secrets* step skips empty values without a notice.
