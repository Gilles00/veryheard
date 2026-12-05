# Testing strategy

Every behaviour change ships with tests; CI runs them all on every PR (`ci-ok`). Tests never depend on each other,
on production data or on wall-clock time (inject `p_now` / a clock).

## What each change needs

| Change | Required tests |
|---|---|
| Migration adding a table | pgTAP: RLS enabled and forced, cross-tenant read/write refused, removed member refused, scopes, customer sees own rows only, layer leakage (`tenant-isolation.md`) |
| Command function | pgTAP: every allowed path, every refusal code, idempotency (`client_id`), events written in the same transaction, `aal2` where required |
| `pg_cron` job function | pgTAP with fixed `p_now`; running twice changes nothing |
| API endpoint | pytest: authz matrix (anonymous, other tenant, wrong role, missing permission, MFA required, suspended member), problem+json codes, idempotency replay/mismatch, throttle, schema conformance against the contract |
| Contract change | `pnpm contracts:check` (lint, oasdiff, drift, codegen) |
| AI capability, prompt, tool or route | Eval quality + red-team sets on fixtures in CI; live nightly (`ai-evals.md`) |
| Web screen | Vitest for logic, Playwright for the journey (393 and 1440 px) in the installed Chrome and, on GitHub, WebKit for Safari; axe accessibility (`browser-tests.md`); core journeys also in real Safari on the Mac (`real-safari.md`) |
| Flutter screen | Widget tests, golden tests at 393 dp, accessibility guideline tests, integration test for the journey |
| Same behaviour on web and Flutter | Parity checks (`parity.md`) |
| Security-relevant change | The matching case in `security-testing.md` |

## Layers of tests

1. **Database (pgTAP)** — the security model lives here, so most authorisation tests do too.
2. **API (pytest + pytest-django + schemathesis)** — runs against the local Supabase stack in CI with real roles;
   schemathesis fuzzes every operation from the contract (no 500s, responses match schemas).
3. **Web**: Vitest for unit tests, Playwright for screens and journeys in the installed Chrome, plus WebKit for
   Safari on GitHub's runners; no browser downloads on the Mac (`browser-tests.md`, D-142, D-143). **Flutter**: flutter_test and integration_test.
4. **End-to-end journeys** (nightly on staging): one per role — customer reports and confirms; agent resolves;
   admin configures; collaborator completes a task; platform support with and without access; company claims.
5. **Non-functional** (before launch and quarterly): load test (k6) to the SLOs, restore drill, pen test.

## Test data

`supabase/seed.sql` (CI only) creates two organisations with every role, customers, conversations with public
messages and notes, cases in every state. Personal data in fixtures is fake and follows the global demo dataset (`demo-data.md`, D-152): launch-market
names, currencies and time zones, `.test` emails and fiction-range phone numbers, never Ugandan data.

## Files

`demo-data.md` · `tenant-isolation.md` · `parity.md` · `browser-tests.md` · `real-safari.md` · `ai-evals.md` · `security-testing.md`
