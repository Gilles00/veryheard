# Veryheard — instructions for coding agents

Veryheard (`veryheard.com`) is a customer resolution network: a free customer app
(web PWA + Flutter for iOS and Android) where people reach companies through Veryheard AI and chat, and a
paid workspace where companies turn conversations into owned, measured cases. It launches in global
markets first (D-117). **Security and privacy come before features.**

These instructions bind every agent working here: **Claude Code builds and debugs in its main session; a
reviewer that did not write the change reviews every code pull request (the Claude Code `reviewer` subagent, plus
`security-reviewer` for high-risk changes); a human merges** (D-168, D-191). Claude Code's subagents in
`.claude/agents/` follow this file too (D-169). `CLAUDE.md` imports this file.

## 1. Where the truth lives (in this order)

1. `docs/architecture/decisions/` — decisions override every other document. Open questions live in
   `docs/architecture/decisions/open-questions.md`; never build on one marked blocking.
2. `docs/contracts/` — exact interfaces: HTTP (OpenAPI 3.1), database tables and functions, realtime
   topics, storage, domain events. Code must match them; change them first, in the same PR.
3. `docs/features/` — business rules shared across screens (states, permissions, limits, defaults).
4. `docs/architecture/` — where each kind of logic runs and how the system is secured.
5. `docs/experiences/` and `docs/design/` — what each user sees; Figma node IDs.
6. `docs/delivery/` — roadmap (`m0.md` … `m24.md`), work items, testing, runbooks.

Start every task at `docs/README.md` (task index) and the work item you were given. Read the documents it
links, not the whole tree. Find a decision by ID (`grep -n "D-161" docs/architecture/decisions/*.md`) and read only
that row and the rows it names (extends / amended by / superseded by); never read a decisions file whole unless the
work item says so.

## 2. Rules that are never broken

1. **Tenant isolation.** Every tenant row has `org_id`; composite foreign keys `(org_id, id)`; RLS on every
   table, default deny; permission checks through `private.can_act()`; a cross-tenant pgTAP test for every
   new table and command (D-013).
2. **One public API.** Web and Flutter reach business data only through the Django REST API (`/v1`).
   They use Supabase directly only for Auth, private Realtime channels and Storage transfers through signed
   URLs. No client reads or writes tables through the Supabase Data API (D-111).
3. **Writes through command functions.** Every business write is one SQL command function in schema
   `app` (one transaction, writes `domain_events`). Django calls it; Django never writes business tables
   through the ORM (D-113). Django runs each user request as role `authenticated` with the caller's JWT
   claims so RLS applies; the service connection is used only by code marked `@system_task` (jobs, webhooks).
4. **Supabase owns the schema.** Only SQL migrations in `supabase/migrations` change the database. Django
   models are `managed = False`; `makemigrations` never runs for business apps (D-112).
5. **Layers never leak.** Public messages, internal notes, restricted notes, AI-derived data and audit
   records live in separate tables and topics. Derived data (summaries, embeddings, search rows) inherits
   the most restrictive layer of its sources. No customer-facing view, endpoint, topic, push payload,
   cache or AI context ever touches an internal or restricted layer (D-014, D-122).
6. **No invented facts.** No ETA without a basis (D-018); delivery states only as providers report them;
   no metric without its definition and sample size; AI shows the source of every company detail.
7. **Platform staff see no tenant content** without a support-access grant (D-029). BPO access only through
   active grants (D-030).
8. **Never break a released client.** API changes are additive within `/v1`; a breaking change needs `/v2`.
   `oasdiff` must pass; the backend supports the two latest app versions (D-060, D-115).
9. **Secrets** live only in Vercel (sensitive env vars), Supabase Vault, Supabase function secrets and
   GitHub Environments. Clients hold only publishable values. Never log tokens, codes, emails, phone
   numbers, message bodies or AI prompts with customer content.
10. **Supply chain.** Latest stable versions, lockfiles committed, 7-day cooldown, Actions pinned to full
    SHAs, no git or URL dependencies, install scripts off by default (D-124). Read the docs of the
    **installed** version before using a library API.
11. **AI proposes, people confirm, commands act.** Every AI capability runs through the gateway with at least
    two approved providers, budgets, redaction and logging without content (D-072, D-074, D-121). A company's own
    provider keys (D-179) are Vault secrets read only by the gateway's key loader; a company may run on one own
    provider, and when it fails the work goes to people.
12. **Ask, don't guess.** Unknown names, labels, rules, limits or library APIs → ask in the session and add
    the question to `open-questions.md`. Do not build on a blocking question.

13. **Screens come from Figma (D-161).** Before building any screen, state or layout, find its page in the index
   `docs/design/figma-index/screen-inventory.md`, then its Figma node ID in that page's file in
   `docs/design/figma-index/screens/`. **Not in Figma** → stop before writing UI code and ask Gordon
   whether to (a) design it in Figma first (the default) or (b) build it in code from existing components and
   tokens only and add it to Figma afterwards; record the answer in the work item. **In Figma but not marked Ready
   for dev** → say so in your plan and wait for Gordon's go-ahead. Never invent a component, colour, spacing value
   or text style outside the design system (`docs/design/`); if one seems needed, ask. Applies to Claude Code,
   Codex and Cursor alike.

## 3. How work flows

- One work item per session (`docs/delivery/work-items/`). Before coding, list the steps, the documents
  you read and your questions; then build in order contract → security tests from the contract (committed before the
  implementation) → migration → API → UI (D-191).
- Branch from `develop`: `<type>/m<N>-<short-name>`. Conventional Commits with `Refs: M<N>.<n>`.
- **Every commit's author and committer is `Gordon <gmatsiko@byanyuma.com>`** (D-186), for Claude Code, its subagents,
  Codex and every other agent. Check `git config user.name` and `git config user.email` before the first commit of a
  session and set them if they differ; never commit under another identity or override it with `-c user.*`,
  `GIT_AUTHOR_*` or `GIT_COMMITTER_*`. Never add a `Co-Authored-By:` line for Claude, Codex or any agent (D-187).
  **Every migration, RLS change and command function is its own PR** (D-052). Keep PRs under ~400 changed
  lines where possible.
- Review before opening (D-191): run the `reviewer` subagent on every code PR (and `security-reviewer` too for
  auth, two-step sign-in, RLS, command functions, billing, AI safety, webhooks, uploads, secrets or CI; no review
  agent for docs-only PRs) and fix every P0 and P1. Docs-only means every changed file is Markdown under `docs/` or
  at the root; any change under `.claude/`, `.github/`, `scripts/`, `supabase/`, `apps/` or `packages/` is a code PR,
  and `.claude/settings.json`, `.claude/hooks/` or `.github/workflows/` also get `security-reviewer`. Open the PR with `gh pr create` using
  `.github/pull_request_template.md` (a code PR as a draft first, so CI runs before the review, D-204), post the review
  report as a comment, then stop. After Gordon's review, fix every
  P0 and P1 finding (or explain in a reply why it is wrong), push, re-check the fix commits, and stop again
  (`docs/delivery/runbooks/code-review.md`). Never merge without Gordon's approval; on a branch under review add
  commits rather than rewriting them (`--force-with-lease` on your own branch is allowed, D-188); never deploy staging
  or production yourself (deploys start only from a merge; dispatching the deploy workflow is blocked, and re-running
  a CI run needs Gordon's approval).
- Cloud database commands only through `scripts/supabase-dev.sh` (`pnpm db:*`), which refuses every project
  but the dev project.
- When the user answers a question, record it as a decision and update the affected docs in the same PR.

## 4. Definition of done (every PR)

- Lint, format, type checks and tests pass locally and in CI (`ci-ok` is green).
- Contracts updated first (OpenAPI, data, realtime, storage, events) and `docs/contracts/changelog.md`
  has a line if a client-visible contract changed.
- New table/command → pgTAP tests for isolation, roles, scopes and layer leakage. New endpoint →
  API tests for authz (anonymous, other tenant, wrong role, MFA required) and schema conformance.
- UI → screenshots at 393 px (and 1440 px for web) beside the Figma node ID; every state shown. A screen with no
  Figma node carries Gordon's recorded answer from the work item (D-161).
- No new dependency without a line in the PR saying why, its licence and its version age.
- Docs updated when behaviour changed; roadmap acceptance boxes ticked.

## 5. Repository map (target; built in M0)

```
apps/api/         Django 6.1 + DRF on Vercel Functions (Python 3.14): /v1 API, AI gateway, integrations, job endpoints
apps/customer/    Next.js 16: customer web app, PWA, public company pages, widget pages
apps/workspace/   Next.js 16: company workspace (BPO later)
apps/console/     Next.js 16: platform console
apps/mobile/      Flutter 3.50: customer app + staff work mode (iOS, Android)
packages/ui/      tokens.json → Tailwind theme; shared React components
packages/core/    formats, validation, error copy, i18n catalogues, auth helpers
packages/api-client/  TypeScript client generated from docs/contracts/http (never edited by hand)
supabase/         migrations/, tests/ (pgTAP), functions/ (Deno: auth hooks, webhook ingest), config.jsonc
scripts/          supabase-dev.sh guard, codegen, seed scripts
docs/             this kit
```

## 6. Commands

Root scripts (`package.json`; Node 26 from `.nvmrc`, pnpm from `packageManager`):

- Working now (M0.1): `pnpm install`, `pnpm dev`, `pnpm build`, `pnpm lint` (ESLint, Prettier check, knip),
  `pnpm format`, `pnpm typecheck`, `pnpm test` (Vitest per package, then the lint-boundary test).
- Supabase (M0.2), through `scripts/supabase-dev.sh`, which reaches only `veryheard-dev` (D-053): `pnpm db:link`,
  `pnpm db:push`, `pnpm db:query` (always read-only), `pnpm db:types`; `pnpm db:reset-dev` is for Gordon at a
  terminal only. pgTAP runs in CI's `db` job, not on this machine: `pnpm db:test` says so unless Docker runs (D-195).
  `pnpm db:role-password veryheard_api` is also Gordon's alone: it prints a new password and its SCRAM statement
  (D-198); agents never run it.
- Placeholders that fail with the work item that brings them: `pnpm api:dev`, `pnpm api:test` (M0.4); `pnpm contracts:check`, `pnpm codegen` (M0.5);
  `pnpm e2e` (M0.6); `pnpm mobile:test` (M0.7); `pnpm fn:test` (M0.8).

## Code Review Rules

These rules are for every reviewer, the Claude Code `reviewer` and `security-reviewer` subagents (D-168, D-191),
and for the main session, which builds to them. Reviewers report P0 and P1 only; the lines below say what counts as P1 here. Cite the rule (for example "AGENTS.md › Tenant isolation") in each
finding. Docs: `docs/delivery/testing/README.md` lists the tests each kind of change needs.

### Severity

- **P0**: data from one tenant or customer reachable by another; internal or restricted content reachable
  by a customer, a push payload or customer-facing AI; authentication or MFA bypass; a secret, token or
  personal data committed or logged; a destructive migration on data in use; a payment or billing state
  that can be forged.
- **P1**: anything else in the sections below.

### Tenant isolation and RLS

- Treat as P1: a new table without `org_id`, RLS enabled, default-deny policies, composite FKs and pgTAP
  cross-tenant tests; a policy or function that trusts an `org_id`, `user_id` or role sent by a client; a
  `security definer` function without `set search_path = ''` or without `revoke execute … from public, anon`.
- Treat as P1: Django code that opens a service-role connection outside a function decorated
  `@system_task`, or that queries without the per-request `authenticated` role and claims.

### API contract

- Treat as P1: any change under `apps/api` that changes request or response shapes without the matching
  change in `docs/contracts/http`; any removed or renamed field, endpoint, enum value or error code in
  `/v1`; a new enum value that clients are not told to handle as unknown; a missing changelog line.
- Treat as P1: an endpoint without explicit permission classes, throttle scope, idempotency for creates
  (`Idempotency-Key` header or `client_id`) and documented error codes.

### Layers and AI

- Treat as P1: a query, serializer, realtime payload, notification, search index or AI prompt that mixes
  internal or restricted layers into anything a customer can receive.
- Treat as P0: a company's own AI provider key (D-179) returned by any endpoint, view, export or event, written to
  a log or error report, or readable by any database role or code path other than the gateway's key loader.
- Treat as P1: an AI call that bypasses the gateway, has a single provider (except a company's own provider keys
  under D-179, whose failure goes to people), calls a company key at any host other than the provider's fixed host,
  sends unredacted personal data, lets the model act without a confirming user action, or stores prompt/response
  text in `ai_runs`.
- Treat as P1: embeddings from different models stored or compared in the same index version.

### Security and privacy

- Treat as P1: secrets in code or config; missing webhook signature checks (Brevo signs none: its `/email` route uses the bearer token and IP checks of D-183 instead); signed URLs longer than 5
  minutes; HTML rendered from user content without sanitising; SSRF-able URL fetches without the allow-list
  helper; missing Turnstile check on an anonymous or abuse-prone endpoint; new personal-data fields not in
  `docs/features/privacy-and-data-rights/README.md`; a customer phone number, date of birth or location
  being stored (D-095).
- Treat as P1: customer content (message or note text, AI text, names, emails, phone numbers) put into an exception
  message or a log field; crash reports keep exception messages, redacted, so the content itself must stay out (D-207).
- Treat as P1: CORS wider than the app origins; CSP or security headers weakened; cookies without
  `Secure`, `HttpOnly` (where possible) and `SameSite`.

### Migrations and data

- Treat as P1: a migration that is not backward compatible with the previous API release and the two
  latest mobile releases (expand → migrate → contract); a business record deleted by app code; changes to
  append-only tables (`case_events`, audit logs, `domain_events`) other than inserts.

### Dependencies and CI

- Treat as P1: a new dependency without a pinned version in a lockfile, published less than 7 days ago
  without a recorded security exception, fetched from git/URL, or with install scripts allowed; a GitHub
  Action not pinned to a full commit SHA; a workflow with `pull_request_target` running untrusted code or
  with write permissions it does not need.

### Design system (D-161)

- Treat as P1: UI for a screen or state with no Figma node ID in the PR and no recorded answer from Gordon in the
  work item; colours, spacing, radii or type written as raw values where a design token exists; a new component
  that duplicates one in the library.

### Agent guardrails (D-169)

- Treat as P1: a commit in the PR whose author or committer is not `Gordon <gmatsiko@byanyuma.com>` (D-186).
- Treat as P0: a change that widens `.claude/settings.json`, weakens or removes a rule in `.claude/hooks/guard.mjs`,
  or gives a subagent edit tools it did not have, unless Gordon wrote it or approved it in the PR.

### Tests and parity

- Treat as P1: behaviour changes without tests; tests that depend on wall-clock time instead of injected
  `p_now`; web and Flutter behaving differently for the same contract (copy, formats, error handling,
  unknown enum values, offline outbox).
- Treat typos in customer-facing copy and docs as P1 when they change meaning.
