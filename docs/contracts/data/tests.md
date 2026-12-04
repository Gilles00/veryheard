# Mandatory database tests (pgTAP, `supabase/tests/`)

Strategy and the full matrix: `docs/delivery/testing/tenant-isolation.md`.

Every migration that adds a table, policy or function adds tests. Mandatory per tenant table: cross-tenant read
and write refused; removed member refused; scope respected; customer sees only own rows; **no path returns an
`internal_notes` row to a customer**; platform staff refused without support access. M8–M9: an unclaimed
organisation exposes nothing to anyone but the customers with a case; `open_claim_link` returns no customer data;
completing a claim moves every waiting case to `new` exactly once; a work-email code is refused unless the domain matches the listing's website and is not a free-mail domain; an unclaimed organisation is invisible to other customers
until `unclaimed_listed_at` is set, and its contact points never appear in public views. Workflow tests: every
allowed transition works, every other one raises `INVALID_STATE`. SLA tests: deterministic `p_now`, calendars
across midnight and holidays, pauses, reopen instances, idempotent escalations (run twice → one firing).

## Further rules

- Every command runs under `set local role authenticated` with test claims (the same path as the API), never as
  `postgres`, so RLS and grants are part of the test.
- `veryheard_api` without `set role` can read and write nothing (grant test).
- Layer tests (D-122): derived rows' `layer` equals the max of their sources; no customer view or retrieval
  function returns L1/L2 rows or text.
- Idempotency: the same `client_id` (or idempotency key) twice returns the original row; a different body
  with the same key fails.
- Billing: entitlements follow the mirrored subscription; `PLAN_LIMIT` and `PAYMENT_REQUIRED` raised where
  `docs/features/billing-and-plans/README.md` says.
- Outreach: no attempt is scheduled for a market whose switch is off, for an opted-out contact or beyond caps.
