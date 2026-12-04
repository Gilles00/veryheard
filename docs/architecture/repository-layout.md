# Repository layout

Target layout after M0 (D-114). Folders appear when the milestone that needs them starts.

```
veryheard/  (Git repository, D-139)
├── AGENTS.md  CLAUDE.md  README.md  SECURITY.md
├── package.json  pnpm-workspace.yaml  turbo.json  .nvmrc  .editorconfig  .gitignore
├── .github/  workflows/  dependabot.yml  CODEOWNERS  pull_request_template.md  ISSUE_TEMPLATE/
├── .claude/  settings.json (allow/deny rules, guard hook), hooks/guard.mjs, agents/*.md (D-169)   .codex/ (optional local config)
├── apps/
│   ├── api/                              Django + DRF (Vercel project veryheard-api)
│   │   ├── pyproject.toml  uv.lock  vercel.json  manage.py  .env.example
│   │   ├── veryheard/
│   │   │   ├── settings/  base.py dev.py test.py prod.py
│   │   │   ├── urls.py  wsgi.py  asgi.py
│   │   │   ├── core/          auth (JWKS), db (role + claims per request), permissions, throttles,
│   │   │   │                  turnstile, idempotency, errors (problem+json), pagination, system_task,
│   │   │   │                  safe_fetch, logging, security headers
│   │   │   ├── domains/       one package per domain: identity, companies, conversations, cases,
│   │   │   │                  workflows, service_levels, notifications, channels, billing, governance,
│   │   │   │                  privacy, claims, search, workspace_setup
│   │   │   │   └── <domain>/  models.py (managed=False) queries.py commands.py serializers.py
│   │   │   │                  views.py urls.py tests/
│   │   │   ├── ai/            gateway.py capabilities/ providers/ routes.yaml prompts/ tools/
│   │   │   │                  redaction.py budgets.py breaker.py streaming.py evals/
│   │   │   ├── integrations/  stripe/ maps/ email/ push/ sms/ voice/ whatsapp/ turnstile/ storage/
│   │   │   └── jobs/          consumers per queue, /internal/jobs views, signature check
│   │   └── tests/             cross-cutting API tests (authz matrix, contract conformance, schemathesis)
│   ├── customer/                         Next.js: customer web, PWA, /c/<handle>, widget pages
│   ├── workspace/                        Next.js: /o/<slug>/..., claim pages
│   ├── console/                          Next.js: platform console
│   └── mobile/                           Flutter (flavours dev, staging, prod)
│       ├── lib/  app/ core/ (api, auth, format, l10n, theme, outbox) features/<feature>/ work_mode/
│       ├── packages/api_client/          generated Dart client (do not edit)
│       ├── l10n/  test/  integration_test/
│       └── android/  ios/
├── packages/
│   ├── ui/            tokens.json (from Figma) → Tailwind theme and Dart theme; React components
│   ├── core/          format, validation, errors → copy, i18n catalogues, env schema, Supabase client factories
│   └── api-client/    generated TypeScript client (do not edit)
├── supabase/
│   ├── config.toml  seed.sql
│   ├── migrations/    <timestamp>_m<N>_<what>.sql
│   ├── tests/         pgTAP (*.test.sql)
│   └── functions/     auth-send-email/  webhook-ingest/  _shared/
├── scripts/           supabase-dev.sh (guard)  codegen.sh  seed-users.ts  tokens-build.ts
├── tests/
│   └── safari/        real-Safari journeys on the Mac (safaridriver, no npm packages; D-144)
└── docs/              this kit
```

## Boundaries enforced by lint

- `apps/customer` and the Flutter customer features must not import workspace or console modules
  (ESLint `no-restricted-imports`; Dart `import_lint` rule); work mode lives in `apps/customer/app/work/`
  and `apps/mobile/lib/work_mode/` with its own data layer.
- `apps/api/veryheard/domains/*` must not import another domain's `models` directly; shared reads go
  through SQL views.
- Customer-facing Django modules (`domains/*/customer_*.py`) must not reference `internal_notes`,
  `restricted_note_access` or L1/L2 views (custom ruff/semgrep rule in CI).
- Generated clients are never edited (CI fails if `pnpm codegen` produces a diff).
