# Database work (migrations, RLS, command functions)

Applies when you change: `supabase/**`, `docs/contracts/data/**`.

High-risk work: use the high-risk model and effort for your agent before you start (`docs/agents/README.md` ›
Models and effort, D-191).

## Read first

- `docs/contracts/data/README.md`, the contract file for the tables you change, `functions.md`, `rls-matrix.md`
  and `tests.md`
- `docs/architecture/database-ownership.md` and `tenancy-and-permissions.md`
- `docs/delivery/testing/tenant-isolation.md` (the isolation and command matrices)
- `docs/delivery/runbooks/supabase.md`

## Steps

1. Change `docs/contracts/data/` first.
2. Write the pgTAP security tests from the contract and the matrices in `tenant-isolation.md` before the migration
   body, and commit them first. Cover every matrix row that applies, the layer tests and the `aal2` cases; use
   injected `p_now`, never wall-clock time.
3. A migration that creates or changes RLS is its own PR. Sibling command functions on the same table share a PR only
   where the work item says so and the two stay under ~400 changed lines together (D-052, D-213).
4. Every tenant table: `org_id`, composite FKs `(org_id, id)`, RLS forced, default deny, `private.can_act()` checks.
   `security definer` functions set `search_path = ''` and `revoke execute … from public, anon`.
5. Privileged commands check `private.aal2()` where the permission catalogue says `aal2` (D-164).
6. Migrations are expand → migrate → contract and never break the previous API release or the two latest app
   versions. Append-only tables only get inserts.
7. Run `pnpm db:test`. Use only the `pnpm db:*` scripts (they refuse every project but dev); the Supabase MCP is for
   reading.
8. Do not touch `apps/` or the UI in the same PR.

## Rules that apply (AGENTS.md; not repeated here)

- § 2 rules 1 (tenant isolation), 3 (command functions), 4 (Supabase owns the schema), 5 (layers)
- § 3 (one migration, RLS change or command function per PR)
- *Code Review Rules* › Tenant isolation and RLS; Migrations and data; Tests and parity
- Review: `reviewer` and `security-reviewer` (D-191)
