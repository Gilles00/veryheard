# API work (Django REST, jobs)

Applies when you change: `apps/api/**`, `docs/contracts/http/**`.

Normal model and effort by default; the high-risk ones when the endpoint touches auth, billing, AI safety, webhooks
or uploads (`docs/agents/README.md` › Models and effort, D-191).

## Read first

- `docs/contracts/http/README.md` and the paths you change in `openapi.yaml`; `docs/contracts/changelog.md`
- `docs/architecture/api-boundary.md` and `tenancy-and-permissions.md`
- `docs/delivery/testing/README.md` (API row) and `security-testing.md` for security-relevant endpoints
- `docs/architecture/ai-platform.md`, `docs/contracts/ai/README.md` and `docs/delivery/testing/ai-evals.md` if the
  endpoint calls AI

## Steps

1. Contract first: change `docs/contracts/http/` and `docs/contracts/changelog.md`, run `pnpm contracts:check` and
   `pnpm codegen`. Never edit the generated clients.
2. Write the authz-matrix tests (anonymous, other tenant, wrong role, MFA required) and schema-conformance tests from
   the contract before the view, and commit them first.
3. Every view: explicit permission classes, a throttle scope, idempotency for creates, documented error codes,
   problem+json errors. Requests run as role `authenticated` with the caller's claims; a service connection only in
   code marked `@system_task`.
4. Endpoints that need `aal2` call `private.aal2()` through the command function, never a client-sent flag.
5. AI calls only through the gateway (two routes, redaction, no content in `ai_runs`).
6. Run `pnpm api:test`. Never log bodies, emails, phones, tokens, codes or AI text.

## Rules that apply (AGENTS.md; not repeated here)

- § 2 rules 2 (one public API), 3 (writes through command functions), 8 (never break a released client),
  9 (secrets), 11 (AI)
- *Code Review Rules* › API contract; Layers and AI; Security and privacy; Tests and parity
- Review: `reviewer`; also `security-reviewer` for the high-risk areas (D-191)
