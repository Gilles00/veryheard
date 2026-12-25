# Database ownership: Supabase SQL migrations vs Django

**Rule (D-112): Supabase SQL migrations own the whole database.** Django reads and calls functions; it never
creates, alters or drops anything.

## 1. Who owns what

| Object | Owner | Where |
|---|---|---|
| Schemas, tables, columns, indexes, constraints, enums | SQL migrations | `supabase/migrations/<timestamp>_m<N>_<what>.sql` |
| RLS policies (tables, `realtime.messages`, `storage.objects`) | SQL migrations | same |
| Command functions (`app.*`), helpers and system functions (`private.*`), triggers | SQL migrations | same |
| `pg_cron` jobs, pgmq queues, buckets, Vault entries' *references*, extensions (`vector`, `pg_trgm`, `pgmq`, `pg_cron`, `pg_net` from M1.2b (D-197), `pgtap` in tests) | SQL migrations | same (extension versions are not pinned: Supabase installs the default) |
| Roles `veryheard_api`, `veryheard_ingest` (D-231), `service_worker` and their grants | SQL migration (no passwords) | Passwords set once per environment by the user (`docs/delivery/runbooks/supabase.md`) |
| Seed data needed in every environment (permission catalogue, role templates, industries, public milestones, workflow templates, plans) | SQL migrations (idempotent `insert … on conflict do nothing`) | same |
| Local/dev-only sample data | `supabase/seed.sql` (CI) and `pnpm db:seed-users` (dev project) | never staging or production |
| Django read models | Django, `managed = False`, `db_table = '"app"."<table>"'` | `apps/api/veryheard/domains/<domain>/models.py` |
| Generated types | `pnpm db:types` → `packages/core/src/db.types.ts` (web server code only) | regenerated after each migration |

Django settings: `MIGRATION_MODULES = {app: None for every veryheard app}`; `INSTALLED_APPS` excludes
`django.contrib.admin`, `auth`, `sessions`, `messages`, `contenttypes` (DRF runs with
`UNAUTHENTICATED_USER = None` and our own user object built from JWT claims). If a library needs
`contenttypes`, ask first.

## 2. Schemas

| Schema | Holds | Exposed through Data API? | Who may use it |
|---|---|---|---|
| `app` | Business tables, views (`security_invoker = true`), command functions | No | `authenticated`, `anon` (public views and public commands only) via Django; RLS on every table |
| `private` | Helpers called by policies, system functions, inboxes, job state, rate limits, idempotency keys, nonces, AI route health | No | `service_worker` (execute); `authenticated` and `anon` get `usage` only for the request pipeline functions (M0.3, D-199) and helpers that policies call; `veryheard_ingest` gets `usage` only for `ingest_provider_event` (D-231) |
| `public` | Nothing (kept empty) | — | — |
| `audit` | Append-only audit tables (`org_audit_log`, `platform_audit_log`) | No | Insert via functions only; select via views with RLS |
| `auth`, `storage`, `realtime`, `extensions`, `pgmq`, `cron`, `net`, `vault` | Supabase-managed | — | Never altered except policies on `storage.objects` and `realtime.messages` |

## 3. Roles

```
veryheard_api   LOGIN NOINHERIT   member of: authenticated, anon, service_worker   (owns nothing)
veryheard_ingest LOGIN NOINHERIT  member of: nothing; usage on private, execute on private.ingest_provider_event only
                                  (webhook-ingest's login, D-231; statement_timeout 2s; owns nothing)
service_worker  NOLOGIN           execute on private.* system functions; no table privileges
authenticated / anon              Supabase roles; table privileges: SELECT where a policy allows, nothing else
```

`veryheard_api` must `set local role` before every statement; with `NOINHERIT` it can do nothing on its own.
M0.2 runs these grants and M0.4 confirms them through the API; the result and the fallback, if taken, are recorded in
`docs/architecture/decisions/stack-and-architecture.md` › *M0 spike results* (the fallback is applied in the PR that
finds the failure and approved by Gordon when he merges it).

## 4. Migration rules

- One migration per PR (D-052). Name `<UTC timestamp>_m<milestone>_<what>.sql`; never edit a merged migration;
  fix forward.
- **Expand → migrate → contract.** A migration must work with the previous API release and the two latest
  mobile releases: add columns nullable or with defaults; backfill in a separate migration or job; drop or
  tighten only after every reader has stopped using the old shape (track in the PR).
- Every new table: `org_id` (tenant tables), PK `id uuid default gen_random_uuid()`, `created_at`,
  `updated_at` via trigger, RLS enabled and forced (`alter table … force row level security`), default-deny,
  `revoke all … from anon, authenticated`, then explicit `grant select` where a policy allows reads.
- Every function: `security definer` only when needed, `set search_path = ''`, fully qualified names,
  `revoke execute … from public, anon`, explicit grants; in a `security definer` body, type names too
  (`pg_catalog.uuid`, `pg_catalog.text`, `pg_catalog.jsonb`, `pg_catalog.timestamptz`), because with an empty
  `search_path` Postgres still looks types and tables up in the session's temporary schema first, and the caller
  read with `private.uid()`, never `auth.uid()` or `auth.jwt()` (D-199); errors raised as `P0001` with the code as message.
  Since M0.2, `alter default privileges for role postgres revoke execute on functions from public` means a new
  function is executable by nobody until its migration grants it; the per-function revoke stays as a second lock.
  In schema `public`, the M0.2 migration also removes Supabase's defaults for `anon`, `authenticated` and
  `service_role` (tables, sequences, functions), and pgTAP checks that `public` holds nothing, so a name written
  without its schema fails a test instead of reaching request roles.
- Schemas `app`, `private` and `audit` grant nothing to `public`, `anon` or `authenticated` by default; each
  migration grants `usage` with the first object that needs it.
- Append-only tables (`case_events`, audit tables, `domain_events`): no update/delete grants plus a
  `private.forbid_mutation()` trigger that raises `FORBIDDEN`.
- Large tables: indexes created `concurrently` in their own migration; never lock a hot table for long.
- Each migration ships pgTAP tests in `supabase/tests/` (`docs/delivery/testing/tenant-isolation.md`).
- `supabase db lint` and Supabase security and performance advisors run in CI; no new warnings.

## 5. Keeping Django in step

- `pnpm api:schema-check` (CI job `api`) runs Django's system checks plus a test that selects one row shape
  from every unmanaged model and compares Django fields with `information_schema.columns` (names, types,
  nullability). A mismatch fails the build.
- When a migration changes a table Django reads, the same PR updates the unmanaged model and the contract.

## 6. Environments

Dev project (cloud, D-053) through `scripts/supabase-dev.sh` only; CI uses `supabase start` on the runner;
staging and production change only through `deploy.yml` (called from `ci.yml`) (`docs/delivery/runbooks/deployments.md`).
