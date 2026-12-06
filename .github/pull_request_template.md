## What and why
Work item: <!-- e.g. M3.3 — docs/delivery/work-items/m3/M3.3-....md -->
<!-- One or two sentences: what this PR does and why. -->

## Changes
-

## Contracts
- [ ] No contract change
- [ ] Contract changed first in this PR (`docs/contracts/...`), `docs/contracts/changelog.md` updated, change is additive
- Clients that must change: <!-- web / Flutter / none -->

## Database
- [ ] This PR holds exactly one migration, RLS change or command function (D-052), or none
- [ ] pgTAP tests: cross-tenant, roles, scopes, layer leakage where relevant (`docs/delivery/testing/tenant-isolation.md`)
- [ ] Backward compatible with the previous API release and the two latest app versions (expand → migrate → contract)

## Security and privacy
- [ ] No secrets, tokens or personal data in code, logs, fixtures or screenshots
- [ ] New personal-data fields added to `docs/features/privacy-and-data-rights/README.md` (or none)
- [ ] Security tests (isolation, layers, authz, two-step) written from the contract and committed before the implementation (D-191), or not applicable
- [ ] New endpoints declare permissions, throttles, Turnstile/idempotency where needed; authz tests added
- [ ] AI changes: gateway only, two routes, redaction, evals passed (or not applicable)

## Screens (UI changes only)
| Figma node | 393 px | 1440 px (web layouts) |
|---|---|---|
| | | |
- Parity: <!-- same change on web and Flutter in this PR / follow-up work item link / not applicable -->

## New things to know about
<!-- Dependencies (why, licence, version age), environment variables, edge functions, queues, cron jobs, feature flags. Write "none" if none. -->

## Checks
- [ ] Lint, typecheck, tests, `pnpm api:test`, `pnpm contracts:check` pass locally; pgTAP passes in CI (D-195)
- [ ] Acceptance criteria ticked in `docs/delivery/roadmap/m<N>.md`
- [ ] Docs and decisions updated if behaviour or a decision changed
- [ ] Review report posted for code PRs (`reviewer` subagent; also `security-reviewer` for auth, two-step sign-in, RLS, command functions, billing, AI safety, webhooks, uploads, secrets, CI; none for docs-only PRs): no open P0/P1 (D-191)
