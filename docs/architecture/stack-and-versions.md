# Stack and versions

Policy: D-124 (latest stable, lockfiles, 7-day cooldown, SHA-pinned actions). Baseline: D-126.
The table records the **latest stable release seen on 2026-11-25** (npm, PyPI, pub.dev, GitHub tags). Install
with the lockfile and the cooldown; the installed version (recorded in the lockfile) is the one whose
documentation you read. M0 writes the exact installed versions into the last column; every milestone start
re-checks and bumps (`docs/delivery/runbooks/dependency-updates.md`).

## Runtimes and tools

| Tool | Latest seen | Use | Installed (M0) |
|---|---|---|---|
| Node.js | 26 LTS (26.13.x) | Web apps, tooling (`.nvmrc` = `26`) | 26.13.1 (`engines.node` `>=26 <27`) |
| pnpm | 12.23 | JS package manager (`packageManager` field, with its sha512) | 12.24.0 |
| Turborepo | 2.11 | JS task runner | 2.11.13 |
| Python | 3.14 (3.14.10) | Django API; Vercel supports 3.12–3.14 | 3.14 (`apps/api/.python-version`; 3.14.8 through uv on the Mac) |
| uv | 0.13 | Python packages, lockfile, venvs | 0.12.23 on the Mac; CI's `setup-uv` installs the latest |
| Flutter / Dart | 3.50.1 / 3.14.0 | Mobile | |
| Deno | 2.9 | Supabase edge functions | |
| Supabase CLI | 3.4 (npm `supabase`) | Migrations, local stack, tests, functions | |
| Postgres | 17 (Supabase) | Database | |
| pgvector | 0.8.x (Supabase default) | Vectors (`halfvec`, HNSW) | |
| Vercel CLI | 66.x (68.x on 2026-12-06) | Deploys from CI; pinned in the CI-only `.github/deploy-tools/` lockfile, not the root workspace (M0.1) | 68.0.0 (trust exception below) |
| gitleaks | 8.30 | Secret scanning | |

## Python (apps/api)

| Package | Latest seen | Notes | Installed (M0.4) |
|---|---|---|---|
| Django | 6.1.3 | Move to 6.2 LTS after April 2027 (D-126) | 6.1.3 |
| djangorestframework | 3.18.3 | | 3.18.3 (stubs 3.18.2) |
| drf-spectacular | 0.30.0 | Schema generation for the drift check (D-115) | 0.30.0 |
| psycopg (binary, pool) | 3.3.9 | Supavisor transaction mode: prepared statements off | 3.3.9, pool 3.3.3 (LGPL, D-203) |
| pyjwt + cryptography | 2.15.1 / 50.0.2 | JWKS verification (D-128) | 2.15.1 / 50.0.2 |
| stripe | 17.1.0 | Pin `stripe.api_version` explicitly | |
| anthropic, openai, google-genai, mistralai | 2.14.0, 3.59.0, 3.6.1, 3.9.0 | AI adapters (only those approved, Q-037) | |
| pgvector (python) | 0.5.1 | Vector parameter adapters | |
| httpx | 0.28.1 | Outbound HTTP (through `safe_fetch` for user-supplied URLs) | 0.29.0 |
| django-cors-headers | 4.9.0 | CORS allow-list | 4.9.0 |
| pydantic | 2.14.4 | Typed settings and AI schemas | — (settings read the environment with `veryheard/settings/env.py`) |
| structlog | 26.1.0 | JSON logs with scrubbing | 26.1.0 |
| sentry-sdk | 3.0.0 | Errors (D-182) | 3.0.1 |
| opentelemetry-sdk | 1.45.2 | Traces | |
| pytest, pytest-django, hypothesis, schemathesis | 9.2.0, 4.14.0, 6.170, 4.34 | Tests, property tests, contract fuzzing | pytest 9.2.0, pytest-django 4.14.0 |
| ruff, mypy, django-stubs, bandit, pip-audit | 0.17.6, 2.4.1, 6.1.2, 1.9.4, 2.10.1 | Lint, types, security lint, audit | 0.17.6, 2.4.1, 6.1.2, 1.9.4, 2.10.1 |

## JavaScript / TypeScript (apps/customer, workspace, console, packages)

| Package | Latest seen | Notes |
|---|---|---|
| next | 16.5.0 | Includes the November 2026 security release; stay on the latest 16.x patch. Installed 16.5.0 (M0.6b); `next build` type-checks with the project's TypeScript 7 `tsc` |
| react / react-dom, @types/react, @types/react-dom | 19.3.1, 19.3.3, 19.3.0 | Installed (M0.6b) |
| typescript | 7.0.2 | `strict: true`. Installed 7.0.2 (M0.1); typescript-eslint gets 6.0.3 as its own dependency (below) |
| @supabase/supabase-js, @supabase/ssr | 2.119.2, 0.12.7 | Auth, Realtime, Storage only (D-111) |
| @hey-api/openapi-ts | 0.99.0 | Generates `packages/api-client` (D-115) with its fetch client. Installed 0.99.0 (M0.5b); gets TypeScript 6.0.3 as its own dependency (below) |
| @tanstack/react-query | 5.108.4 | Client data fetching and cache |
| zod | 4.6.7 | Form and env validation |
| next-intl | 4.16.1 | Message catalogues (D-031) |
| tailwindcss, @tailwindcss/postcss | 4.3.5 | Tokens only (D-046). Installed (M0.6a, M0.6b) |
| @fontsource-variable/bricolage-grotesque, @fontsource-variable/work-sans | 5.3.1 | The two families' OFL `.woff2` files, loaded by `next/font/local` in `@veryheard/ui/fonts`; no request to Google. Installed (M0.6b) |
| lucide-react | 1.79.0 | Icons (D-045) |
| @stripe/stripe-js | 10.4.0 | Billing pages only |
| @vis.gl/react-google-maps | 1.10.2 | Maps on web |
| @marsidev/react-turnstile | 1.6.3 | Turnstile widget |
| @sentry/nextjs | 11.17.0 | Errors |
| vitest (+ vite, its peer), @playwright/test | 5.1.1, 1.65.2 | Unit; browser tests in the installed Chrome and, on GitHub, WebKit for Safari (D-142, D-143). Installed @playwright/test 1.65.2 (M0.6b) |
| @axe-core/playwright | 4.14.1 | Accessibility check in every screen test (`accessibility.md`). Installed (M0.6b) |
| safaridriver; `node:test` | Ships with macOS; Node 26 | Real Safari journeys on the Mac, no npm packages (D-144) |
| eslint, prettier, knip | 10.15.0, 3.10.1, 6.48.0 | Lint, format, dead code |
| @eslint/js, typescript-eslint, globals | 10.0.1, 8.74.0, 17.14.0 | ESLint's recommended rules, TypeScript parsing and typed rules, Node globals (M0.1) |
| @redocly/cli | 2.83.0 | OpenAPI lint and bundle |

## Dart / Flutter (apps/mobile)

| Package | Latest seen | Notes |
|---|---|---|
| supabase_flutter | 2.18.3 | Auth, Realtime, Storage only |
| dio | 5.11.1 | HTTP client used by the generated API client |
| flutter_riverpod | 3.5.0 | State management |
| go_router | 18.1.4 | Routing and deep links |
| freezed, json_serializable | 4.0.3, 6.15.2 | Models |
| drift | 2.35.4 | Offline outbox and encrypted work cache |
| flutter_secure_storage | 11.2.0 | Tokens |
| sign_in_with_apple, google_sign_in | 8.2.0, 7.2.0 | Native sign-in |
| firebase_core, firebase_messaging | 5.2.0, 17.1.0 | Push |
| google_maps_flutter | 2.19.0 | Maps |
| mobile_scanner, image_picker | 7.5.0, 1.2.4 | Scan, photos |
| app_links | 7.2.2 | Universal / App Links |
| cloudflare_turnstile | 3.8.1 | Turnstile in the app |
| sentry_flutter | 10.6.0 | Errors |
| intl | 0.20.3 | Formats, ARB catalogues |
| lucide_icons_flutter | 4.0.3 | Icons (record the choice, D-045) |
| very_good_analysis | 11.0.0 | Lints |

## GitHub Actions (pinned by SHA in `.github/workflows/`)

actions/checkout v7.0.1 · actions/setup-node v7.1.0 · actions/setup-python v7.1.0 · pnpm/action-setup v6.1.1
· astral-sh/setup-uv v10.4.0 · subosito/flutter-action v2.23.0 · supabase/setup-cli v3.2.0 ·
denoland/setup-deno v2.0.5 · github/codeql-action v4.39.5 · actions/dependency-review-action v5.0.1 ·
google/osv-scanner-action v2.7.1 · gitleaks/gitleaks-action v3.0.0 · step-security/harden-runner v2.23.0 ·
zizmorcore/zizmor-action v0.9.2 · oasdiff/oasdiff-action v0.2.4 · dorny/paths-filter v4.0.3 ·
amannn/action-semantic-pull-request v6.1.4 · actions/upload-artifact v7.0.2 · actions/github-script v9.0.0 ·
DavidAnson/markdownlint-cli2-action v25.1.0 · lycheeverse/lychee-action v2.9.0.

## Installed in M0.1 (JavaScript tooling)

typescript 7.0.2 · eslint 10.16.0 · @eslint/js 10.0.1 · typescript-eslint 8.74.0 · globals 17.14.0 · prettier 3.10.1 ·
knip 6.49.0 · vitest 5.1.2 · vite 8.4.0 · @types/node 26.6.11 (shared versions in the `catalog:` of
`pnpm-workspace.yaml`). Each is the newest stable release at least 7 days old on 2026-12-06.

typescript-eslint 8.74 accepts `typescript <6.1`, and TypeScript 7 (native) no longer ships the JavaScript API it
parses with. `pnpm-workspace.yaml` therefore gives the typescript-eslint packages TypeScript 6.0.3 as their own
dependency in place of the peer (`packageExtensions` + `overrides … >typescript:peer: "-"`), and `tsc` everywhere
else is TypeScript 7. Remove both blocks when typescript-eslint supports TypeScript 7. `@hey-api/openapi-ts` 0.99.0
prints its output with the same JavaScript API and gets the same two lines (M0.5b); remove them when it supports
TypeScript 7.

## Supply-chain settings (created in M0.1)

```yaml
# pnpm-workspace.yaml — names checked against the pnpm 12 docs (pnpm.io/settings)
minimumReleaseAge: 10080                  # 7 days (D-124), direct and transitive
minimumReleaseAgeStrict: true             # never fall back to a younger version
minimumReleaseAgeIgnoreMissingTime: false # a package the registry cannot date fails instead of skipping the check
minimumReleaseAgeExclude: []              # security exceptions only, exact versions, each with an advisory link in the PR
trustPolicy: no-downgrade                 # fail when a release has weaker publishing trust than an earlier one
strictDepBuilds: true                     # an unreviewed install script fails the install
allowBuilds: {}                           # install scripts blocked unless a package is listed here with a reason
blockExoticSubdeps: true                  # no git/tarball transitive dependencies
engineStrict: true                        # a dependency whose engines.node rejects Node 26 fails
```

`.github/deploy-tools/pnpm-workspace.yaml` carries the same settings.

### Trust-policy exceptions

Approved by Gordon in M0.1 (D-193); exact versions only, re-checked and replaced at every bump.

| Workspace | Entries | Why |
|---|---|---|
| `.github/deploy-tools/` | `vercel@68.0.0`, `@vercel/vc-native-linux-x64@68.0.0` | Since 58.5 (July 2026) Vercel publishes the CLI from its trusted GitHub Actions publisher without the provenance attestations of earlier releases, which `no-downgrade` refuses. The CLI's platform binaries are optional dependencies that pnpm drops silently when they fail the check, so the binary for GitHub's Ubuntu x64 runners is listed too; without it the lockfile would not pin the binary CI runs. Each bump checks that the release's npm trusted publisher (`_npmUser.trustedPublisher.oidcConfigId`) is still `b6cdec03-3644-4f34-8a57-ecfc4a38e162`, the value since 58.5.1. `scripts/deploy-tools-lock.test.mjs` fails a PR whose lockfile lacks the binary, and `deploy.yml` refuses to deploy without it. |

```toml
# apps/api/pyproject.toml
[tool.uv]
exclude-newer = "7 days"
# exclude-newer-package = { "<pkg>" = "<RFC 3339 time>" }  # security exception, with advisory in the PR
```

Dependabot: `cooldown` of 7 days for minor/patch and 14 days for majors; security updates are not delayed
(`.github/dependabot.yml`). Flutter: `pubspec.lock` committed; `flutter pub outdated` reviewed at each
milestone start; no `dependency_overrides` without a decision.
