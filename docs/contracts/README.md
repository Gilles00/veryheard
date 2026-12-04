# Contracts

The exact interfaces every implementation must match. **Change the contract first, in the same PR as the
code**, then run `pnpm codegen` and `pnpm contracts:check`.

| Folder | Contract | Consumers |
|---|---|---|
| `http/` | OpenAPI 3.1 for `/v1` (`openapi.yaml` + `paths/` + `components/`), internal endpoints (`internal.md`) | Web apps, Flutter, widget, console; Django implements |
| `data/` | Tables, columns, enums, constraints, RLS, views, functions per domain | Migrations, Django read models, pgTAP |
| `realtime/` | Private channel topics, who may join, events and payloads | Web, Flutter, SQL triggers |
| `storage/` | Buckets, paths, upload / confirm / download flow | API, clients |
| `events/` | Domain event names, versions, payloads, queue routing | SQL, Django consumers, webhooks (Phase 2) |
| `ai/` | Pilot route candidates, tool and output schemas, prompt and eval starter fixtures | AI gateway and release review |
| `mcp/` | Proposed read-only external tool contracts; no production exposure | Future MCP adapter |
| `changelog.md` | Every client-visible change | Flutter developer, web, reviewers |

## Rules for changing a contract

- **Never break a released client.** Mobile apps stay in use for months (D-060). Within `/v1` do not rename or
  remove an endpoint, field, parameter, enum value, error code, realtime event or event field. Add a new one
  and mark the old one deprecated (OpenAPI `deprecated: true`, `Deprecation`/`Sunset` headers) with a removal
  date agreed with the mobile release plan. Breaking changes need `/v2`.
- Adding an enum value is a change: clients must treat unknown values safely (neutral label, never crash);
  the contract marks such enums `x-extensible-enum: true`.
- Every PR that changes anything here adds a line to `changelog.md` and ticks "Contract changed" in the PR
  template, saying whether the Flutter app or the web apps must change.
- `oasdiff breaking` against `develop` must pass; the Django-generated schema must equal the contract; the
  generated clients must be committed and current.

## Connecting a client

Per environment the user shares: API base URL, Supabase URL, the publishable key (D-054, D-111), Turnstile
site key, restricted Maps keys, Sentry DSN, and test accounts on **staging** only (a customer, an agent and an
admin in two different companies). Never share the secret key, the database password or tokens.

Flutter flavours `dev`, `staging`, `prod` with their own bundle / application ids so all three can be installed
together: `com.veryheard.app.dev`, `com.veryheard.app.staging`, `com.veryheard.app` (D-062; confirm before the
first store upload).

## Display rules shared by every client

Show `customer_label` exactly as returned; never compute your own. Show the ETA only when `eta_at` is not null,
with its basis copy. Formats (case numbers, dates, durations, money, phones):
`docs/design/foundations/copy-and-formats.md`.
