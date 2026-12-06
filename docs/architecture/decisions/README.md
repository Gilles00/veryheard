# Decisions

Decisions override every other document. Each decision has an ID (`D-xxx`), a date, the decision, and why.
Open questions (`Q-xxx`) are in `open-questions.md`; nothing that depends on a **blocking** question is built.

## Files

| File | Covers |
|---|---|
| `product-and-scope.md` | Category, launch markets, scope, company sign-up (D-170), plans, trial, payments model |
| `stack-and-architecture.md` | Stack, Django/Supabase boundary, tenancy, schemas, jobs, contracts, regions, versions; error monitoring (D-182) and email (D-183); *M0 spike results* (filled by M0.2 and M0.4) |
| `security-and-privacy.md` | Identities, sign-up and sign-in by audience (D-171), two-step sign-in, passkeys and recovery (D-164–D-166, D-172, D-173), the Auth admin API for security operations and its journal and reconciliation (D-181, D-185 DEFAULT), tokens, minimum data, secrets, web security, rate limits, security operations (D-167) |
| `chat-and-data-layers.md` | Conversations, layers, idempotency, realtime, chat feature set |
| `ai.md` | Veryheard AI, AI-first features, gateway, providers, vectors, evals, setup assist, the company AI agent, AI agents (D-153–D-160), companies' own AI provider keys (D-179, D-180), pilot route and embedding fallback policy (D-184) |
| `trust-claims-and-outreach.md` | Unclaimed companies, claims, verification, calls and texts to businesses |
| `workspace-and-work-mode.md` | Workspace layout and behaviour, work mode in the app, company workflows |
| `design.md` | Design system, Figma, navigation, accessibility, Figma-first rule for agents (D-161), tokenised Figma (D-162), website restyle (D-163) |
| `process.md` | Ways of working, Git, agents and subagents (D-169), code review (D-168), lean agent setup (D-191), CI, dependencies, environments |
| `open-questions.md` | Questions with a default and what they block |

## Rules

- **Recording**: when Gordon answers a question or decides something, the agent adds the next free ID to
  the matching file (newest at the bottom of its table), marks the question answered in
  `open-questions.md`, and updates every affected document in the same PR. The PR title starts
  `docs(decisions):`.
- **Changing a decision**: never edit the meaning of an existing row. Add a new decision that supersedes or
  amends it, and add a status line to the old row ("Superseded by D-1xx" / "Amended by D-1xx").
- **Defaults**: a value marked **DEFAULT** is a proposal in force until Gordon confirms or changes it.
- **Who decides**: product, scope, pricing, markets, legal and anything touching personal data: Gordon.
  Library choices inside an approved stack: the agent proposes in the work item, Gordon approves in review.

## Next free IDs

`D-196`, `Q-057` (D-194 is the region decision on its own PR).

## Decisions changed by the stack choice (2026-11-25)

| Decision | Status |
|---|---|
| D-010 Keep TypeScript, Next.js and Supabase instead of Django | **Superseded by D-110** (Django REST framework API on Vercel) |
| D-011 Business rules in RPCs; `public` holds what clients use | **Amended by D-111–D-113**: rules stay in SQL command functions (schema `app`), clients reach them only through Django |
| D-012 pnpm monorepo | **Amended by D-114** (adds `apps/api`, `apps/mobile`, generated clients) |
| D-021 Outbox consumed by edge functions | **Amended by D-116** (consumers are Django job endpoints) |
| D-023 Channel secrets in Vault | **Extended by D-130** (all other secrets) **and D-179** (companies' own AI provider keys) |
| D-054 Publishable key in clients | **Amended by D-111** (only for Auth, Realtime and Storage) |
| D-056 Current stable versions | **Superseded by D-124** (dependency policy) |
| D-070, D-077 Case-link texts and verification calls | **Amended by D-127** (off per market until legal sign-off) |
| Q-003 Launch market | **Answered by D-117** (global first, Uganda last) |
| Q-004 Payment provider | **Answered by D-118** (Stripe) |
