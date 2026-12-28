# Veryheard — instructions for coding agents

Veryheard (`veryheard.com`) is a customer resolution network: a free customer app
(web PWA + Flutter for iOS and Android) where people reach companies through Veryheard AI and chat, and a
paid workspace where companies turn conversations into owned, measured cases. It launches in global
markets first (D-117). **Security and privacy come before features.**

These instructions bind every agent working here, Claude Code, Codex and OpenCode alike (D-212): **the agent
Gordon is using builds and debugs in its main session; a reviewer that did not write the change reviews every code
pull request (`reviewer`, plus `security-reviewer` for high-risk changes); a human merges** (D-168, D-191). Subagents
follow this file too (D-169). Codex and OpenCode read it directly; Claude Code reads it through `CLAUDE.md`. Setup per
agent, models and effort: `docs/agents/README.md`.

## 0. Sessions: any agent continues where the last one stopped (D-212)

Gordon switches between Claude Code, Codex and OpenCode, and a session can end at any moment (a usage limit, a crash).
So the state of the work lives in the repository, never only in a chat.

1. **Start, or when Gordon says "resume"**: run `pnpm agent:status`. It prints the branch, its work item and that
   item's *Progress* section, uncommitted and unpushed work, and other items in flight. Continue from **Next**.
   Uncommitted changes are the work of a session that was cut off: read `git diff`, then finish or fix them; never
   discard them without asking Gordon. On `develop` with no item named, ask Gordon which item to take.
2. **Plan in the file**: before writing code, write the plan as the *Progress* checklist of the work item
   (`docs/delivery/work-items/TEMPLATE.md`) and commit it on the branch. A milestone with no work items yet starts with
   writing them (`docs/delivery/work-items/README.md`).
3. **Checkpoint every step**: one step is at most ~150 changed lines, not counting generated files. Commit it with its
   box ticked and **Next** updated in the same commit, then push the branch. If you must stop mid-step, commit what
   you have as `wip:` and say in **Next** what is missing.
4. **Questions in the file**: a question for Gordon goes under *Progress › Questions* and his answer is written there
   (and as a decision when it is one) before you act on it.
5. **"handoff"** (or when your limit is near): commit and push, then write under *Progress › Handoff* what is
   half-done, what failed and what to try next, in at most 15 lines, and commit that too.
6. **Keep sessions short**: one work item per session; start a fresh session (`/clear` in Claude Code, a new session
   in Codex or OpenCode) after each merged PR and after every 3–4 steps. The file carries the state, so a fresh session
   loses nothing and costs far less than a long one.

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

Before changing files in an area, read its rule file (it lists what to read first and the area's steps):
`docs/agents/rules/database.md` (migrations, RLS, command functions), `api.md` (Django API), `security.md` (auth,
two-step, billing, webhooks, uploads), `web.md` (web apps, design system). AI features: `docs/architecture/ai-platform.md`,
`docs/contracts/ai/README.md`, `docs/delivery/testing/ai-evals.md`. CI and secrets: `docs/delivery/runbooks/ci-cd.md`,
`secrets-and-rotation.md`, `dependency-updates.md`, `docs/architecture/environments-and-config.md`.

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
   or text style outside the design system (`docs/design/`); if one seems needed, ask. Applies to every agent
   (Claude Code, Codex, OpenCode, Cursor).

## 3. How work flows

- One work item per session (`docs/delivery/work-items/`). Before coding, write the steps, the documents you
  read and your questions into the item's *Progress* section (§0); then build in order contract → security tests from
  the contract (committed before the implementation) → migration → API → UI (D-191).
- Branch from `develop`: `<type>/m<N>-<short-name>`. Conventional Commits with `Refs: M<N>.<n>`.
- **Every commit's author and committer is `Gordon <gmatsiko@byanyuma.com>`** (D-186), for Claude Code, its subagents,
  Codex and every other agent. Check `git config user.name` and `git config user.email` before the first commit of a
  session and set them if they differ; never commit under another identity or override it with `-c user.*`,
  `GIT_AUTHOR_*` or `GIT_COMMITTER_*`. Never add a `Co-Authored-By:` line for Claude, Codex or any agent (D-187).
  **A migration that creates or changes RLS is always its own PR; sibling command functions on the same table may
  share one** (D-052, D-213). A PR stays under ~400 changed lines, not counting generated files and lockfiles; a
  roadmap row that needs more is split into lettered items before it is built (D-213).
- Review before opening (D-191, D-213): run `reviewer` on every code PR (and `security-reviewer` too for RLS,
  command functions, auth, two-step sign-in, billing, webhooks, uploads or AI safety; no review agent for docs-only
  PRs) and fix every P0 and P1. Any agent can review, as a subagent or a fresh session; both follow
  `docs/agents/prompts/` (D-212). Docs-only means every changed file is Markdown under `docs/` or at the root; any
  change under `.agents/`, `.claude/`, `.codex/`, `.opencode/`, `.github/`, `scripts/`, `supabase/`, `apps/` or
  `packages/` is a code PR. CI workflows, scripts, tooling and the agent guardrails get `reviewer` only; a change
  to the guardrails also needs Gordon's written approval in the PR (D-213). Open the PR with `gh pr create` using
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
- The item's last PR marks it `DONE (#n)` in its `Status:` line and its roadmap row, and ticks its Done-when boxes, so
  the merge completes it; a merged item never stays `TODO` or `IN PROGRESS` (D-227).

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

- Any session: `pnpm agent:status` (where the work stands, §0).
- Working now (M0.1): `pnpm install`, `pnpm dev`, `pnpm build`, `pnpm lint` (ESLint, Prettier check, knip),
  `pnpm format`, `pnpm typecheck`, `pnpm test` (Vitest per package, then the lint-boundary test).
- Supabase (M0.2), through `scripts/supabase-dev.sh`, which reaches only `veryheard-dev` (D-053): `pnpm db:link`,
  `pnpm db:push`, `pnpm db:query` (always read-only), `pnpm db:types`; `pnpm db:reset-dev` is for Gordon at a
  terminal only. pgTAP runs in CI's `db` job, not on this machine: `pnpm db:test` says so unless Docker runs (D-195).
  `pnpm db:role-password veryheard_api` is also Gordon's alone: it prints a new password and its SCRAM statement
  (D-198); agents never run it.
- Contracts (M0.5a): `pnpm contracts:lint` (Redocly with `redocly.yaml`; errors for M0 and M1 operations, warnings
  for later ones) and `pnpm contracts:bundle` (one file at `build/openapi.json`, git-ignored). `pnpm codegen` (M0.5b)
  writes the whole of `packages/api-client` from that bundle; commit what it writes. `pnpm contracts:check` (M0.5c)
  runs lint, codegen (a change in `packages/api-client` fails), the drift test and the breaking-change check against
  `CONTRACTS_BASE_REF` (default `origin/develop`; CI uses the PR's target branch, D-214); without `oasdiff`
  installed it says that check runs in CI.
- Browser tests (M0.6b): `pnpm e2e` (every Playwright test) and `pnpm e2e:smoke` (the smoke set) in the installed
  Chrome; each app's `webServer` starts it on its port. No browser is ever downloaded on the Mac (D-142); WebKit runs
  in CI.
- Placeholders that fail with the work item that brings them: `pnpm api:dev`, `pnpm api:test` (M0.4);
  `pnpm mobile:test` (M0.7).
- Edge functions (M0.8): `pnpm fn:test` runs the Deno tests in `supabase/functions` (Deno 2 on the Mac; no network,
  fakes for the database and providers). CI also runs `deno fmt --check`, `deno lint` and `deno check` there.

## 7. Tools and limits (every agent)

- **Guardrails**: the same rules run in every agent: `.claude/hooks/guard.mjs` through `.claude/settings.json` in
  Claude Code, `.codex/hooks.json` and `.codex/rules/` in Codex, `.opencode/plugins/veryheard-guard.js` and
  `opencode.jsonc` in OpenCode (D-169, D-188, D-212). A blocked call or a refused prompt is the answer: never look for
  another way to run it; tell Gordon what you need. Codex cannot show Gordon the guard's prompt, so a step that needs
  his approval is handed to him to run himself. Only Gordon edits the guardrails.
- **Git and GitHub** (D-188): push your own branches (`--force-with-lease` on them is fine), open, edit, label and
  close PRs and issues and reply to review comments without asking. Pushing to `main` or `develop`, re-running CI,
  merging, running workflows, releases, repository settings and other GitHub API writes need Gordon: say what you
  are about to do and why first. Never change GitHub secrets, branch protection, rulesets or environments.
- **Supabase and Vercel, MCP or CLI**: reads run freely; every write prompts Gordon (D-211). Say in your reply what
  it does and which project it reaches before the prompt. Inspect the dev project by default
  (`docs/delivery/runbooks/local-setup.md`); schema changes still go through migrations.
- **Figma MCP**: `get_design_context` and `get_screenshot` with the node IDs from the screen inventory (§2 rule 13).
  Generated code is a reference; rebuild with our components and tokens.
- **Library APIs**: read the docs of the installed version (`pnpm why`, `uv pip show`, `flutter pub deps`).
- **Never**: edit generated files (`packages/api-client`, `apps/mobile/packages/api_client`, database types; change
  the contract and run `pnpm codegen`); run `playwright install`, download browsers, Xcode platforms or iOS Simulator
  runtimes (D-142, D-144); add `--no-verify`, disable a test, lower a threshold or widen a permission to make CI pass.

## Code Review Rules

These rules are for every reviewer, `reviewer` and `security-reviewer` in any agent (D-168, D-191, D-212), and
for the main session, which builds to them. Reviewers report P0 and P1 only; the lines below say what counts as P1 here. Cite the rule (for example "AGENTS.md › Tenant isolation") in each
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
  weakens the Codex or OpenCode guardrails (`.agents/guard/`, `.codex/`, `.opencode/`, `opencode.jsonc`, D-212), or
  gives a subagent edit tools it did not have, unless Gordon wrote it or approved it in the PR.

### Tests and parity

- Treat as P1: behaviour changes without tests; tests that depend on wall-clock time instead of injected
  `p_now`; web and Flutter behaving differently for the same contract (copy, formats, error handling,
  unknown enum values, offline outbox).
- Treat typos in customer-facing copy and docs as P1 when they change meaning.
- Treat as P1: the last PR of a work item that does not mark it `DONE` in its `Status:` line and roadmap row, or a
  roadmap row that disagrees with its work item (D-227).
