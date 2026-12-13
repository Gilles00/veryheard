# Veryheard documentation

This documentation is the exact rule set every coding agent (Claude Code, Codex, OpenCode and their review subagents) follows to build Veryheard. Decisions in
`architecture/decisions/` override everything else.

## I'm working on X → start here

| Task | Read first | Then |
|---|---|---|
| Any work item | `../AGENTS.md`, the work item in `delivery/work-items/` | The documents the work item links |
| A milestone with no work items yet | `delivery/roadmap/m<N>.md` | `delivery/work-items/README.md` (write them first) |
| A migration, table, RLS policy | `contracts/data/README.md`, the domain file in `contracts/data/` | `architecture/database-ownership.md`, `architecture/tenancy-and-permissions.md`, `delivery/testing/tenant-isolation.md` |
| A command function (business write) | `contracts/data/functions.md` | The feature folder for its rules; `contracts/events/README.md` |
| A Django endpoint | `contracts/http/README.md`, the path file in `contracts/http/paths/` | `architecture/api-boundary.md`, `architecture/security-architecture.md` §4 |
| Company sign-up and taking over a profile customers created | `features/companies-and-claims/README.md` › Company sign-up | `experiences/company-workspace/onboarding-claim-and-ask-ai.md` |
| Auth, sign-up and sign-in, two-step sign-in (passkeys, authenticator apps, email codes, backup codes), passwords and recovery, roles | `features/identity-and-membership/README.md` | `experiences/company-workspace/sign-in-and-security.md`, `experiences/customer/sign-in-and-account.md`, `architecture/tenancy-and-permissions.md` |
| Chat, messages, notes, attachments | `features/conversations/README.md`, `features/conversations/data-layers.md` | `architecture/chat-architecture.md`, `contracts/realtime/README.md`, `contracts/storage/README.md` |
| Cases, states, tasks | `features/cases/README.md` | `features/workflows-and-routing/README.md`, `features/service-levels/README.md` |
| SLA clocks, ETA, escalation | `features/service-levels/README.md` | `architecture/events-and-jobs.md` |
| Veryheard AI (customer side) | `features/veryheard-ai/README.md`, `features/veryheard-ai/safety-rules.md` | `architecture/ai-platform.md`, `experiences/customer/home-and-veryheard-ai.md` |
| AI agents for companies (a team of AI agents with their own knowledge collections, tools, queues and autonomy; agentic RAG) | `features/veryheard-ai/ai-agents.md`, `features/veryheard-ai/company-agent.md`, `features/veryheard-ai/safety-rules.md` | `architecture/ai-platform.md` §5a, `contracts/data/ai-and-vectors.md`, `experiences/company-workspace/inbox-and-cases.md` (A45), `configuration.md` (A08, A44) |
| Companies' own AI provider keys (bring your own key when AI credits run out) | `features/veryheard-ai/own-ai-providers.md` | `architecture/ai-platform.md` §2a, `contracts/data/ai-and-vectors.md` → Company AI providers, `experiences/company-workspace/configuration.md` (A59) |
| AI gateway, providers, vectors | `architecture/ai-platform.md`, `contracts/ai/README.md` | `contracts/data/ai-and-vectors.md`, `delivery/testing/ai-evals.md` |
| Veryheard MCP (proposal) | `architecture/mcp-server.md` | `contracts/mcp/tools.yaml`; not a pilot dependency |
| Unclaimed companies, outreach, claims | `features/companies-and-claims/README.md` | `contracts/data/claims-and-outreach.md`, `product/markets-and-compliance.md` |
| Payments, plans, seats | `features/billing-and-plans/README.md` | `architecture/integrations.md` → Stripe, `contracts/data/billing.md`, `delivery/runbooks/stripe.md` |
| Maps, places, location | `features/maps-and-location/README.md` | `architecture/integrations.md` → Google Maps |
| Notifications (push, email) | `features/notifications/README.md` | `architecture/events-and-jobs.md` |
| Channels (widget, WhatsApp, email) | `features/channels/README.md` | `experiences/website-widget/README.md` |
| Workspace screens | `experiences/company-workspace/README.md` | `design/figma-index/screens/20-workspace.md` |
| Customer app screens (web or Flutter) | `experiences/customer/README.md` | `design/foundations/`, `delivery/testing/parity.md` |
| Browser tests (Playwright, real Safari) | `delivery/testing/browser-tests.md` | `delivery/testing/real-safari.md`, `delivery/testing/README.md`, `delivery/testing/security-testing.md` |
| Staff on the phone (work mode) | `experiences/staff-work-mode/README.md` | `features/conversations/data-layers.md` |
| Platform console | `experiences/platform-console/README.md` | `features/platform-governance/README.md` |
| Privacy, deletion, export | `features/privacy-and-data-rights/README.md` | `product/markets-and-compliance.md` |
| Abuse, reports, rate limits | `features/trust-and-safety/README.md` | `architecture/security-architecture.md` |
| Dashboards and KPIs | `features/reporting/README.md` | — |
| CI/CD and GitHub workflows | `delivery/runbooks/ci-cd.md` | `.github/workflows/`, `delivery/runbooks/deployments.md` |
| Dependencies and versions | `architecture/stack-and-versions.md` | `delivery/runbooks/dependency-updates.md` |
| Secrets, environments, domains | `architecture/environments-and-config.md` | `delivery/runbooks/secrets-and-rotation.md`, `delivery/runbooks/cloudflare.md` |
| Something broke in production | `delivery/runbooks/incident-response.md` | `architecture/observability.md`, `delivery/runbooks/rollback.md` |
| Security overview (testing, governance, observability, rollback, guardrails) | `architecture/security-architecture.md` §9 | The documents it lists |
| Claude Code agents and code review (D-191) | `delivery/runbooks/agents.md` | `delivery/runbooks/code-review.md`, `../CLAUDE.md` |
| Switching between Claude Code, Codex and OpenCode; resuming any session (D-212) | `agents/README.md` | `../AGENTS.md` §0, `agents/cost-audit-2026-12.md` |

## The folders

| Folder | Answers | Changes when |
|---|---|---|
| `product/` | Why, for whom, boundaries, markets, plans, scope, words | Strategy changes |
| `experiences/` | What each user sees and can do, screen by screen | A screen or journey changes |
| `features/` | Business rules shared across experiences | A rule, limit or default changes |
| `architecture/` | Where logic runs, how it is secured, which stack | Infrastructure or a boundary changes |
| `architecture/decisions/` | Every decision (D-xxx) and open question (Q-xxx) | Gordon decides or answers |
| `contracts/` | Exact interfaces (HTTP, data, realtime, storage, events) | Before the code that implements them |
| `design/` | Tokens, components, Figma index and brief | Figma changes |
| `delivery/` | Roadmap, work items, tests, runbooks | Work is planned, done or operated |

## Conventions

- IDs: `D-xxx` decisions · `Q-xxx` questions · `M<N>` milestones and `M<N>.<n>` items (file `m<N>.md`) ·
  screens `C` customer, `G` widget, `A` workspace (A30–A34 work mode), `B` BPO, `S` console · `F` prototype
  flows · `J` journeys.
- **DEFAULT** marks a starting value that a company or the console may change within limits, or a
  proposal pending Gordon's confirmation. Never silently change a DEFAULT; record the change as a decision.
- "Command" = a SQL command function in schema `app` (also called RPC). Command names like
  `report_issue` are domain operations: each is exposed by one `/v1` endpoint (`contracts/http`) and
  implemented by one function (`contracts/data/functions.md`).

## Share with the Flutter developer

`product/`, `experiences/customer/`, `experiences/staff-work-mode/`, `features/`, `contracts/`,
`design/`, `delivery/testing/parity.md`, `delivery/runbooks/mobile-releases.md`, and the generated Dart
client.
