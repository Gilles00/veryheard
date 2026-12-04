# Roadmap

Build in this order. One file per milestone (`m0.md` … `m24.md`). Each item is one branch and one PR, except
that **every migration, RLS change and command function is its own PR** (D-052). Tick acceptance criteria in the
PR that completes them.

**Status values**: `TODO`, `IN PROGRESS`, `DONE`, `BLOCKED (Q-xxx)`. Do not start a milestone until the previous
one is `DONE`, unless Gordon says so. Before the first item of a milestone, write its work items
(`docs/delivery/work-items/README.md`) and re-check dependency versions (D-124).

## Phase 0 — Discovery, accounts and legal (Gordon, alongside M0–M2)

| ID | Task | Status |
|---|---|---|
| P0.1 | Interview 15–25 companies in the first markets (Q-032) in one or two verticals (retail/e-commerce, field services, logistics, solar); map their support process and baseline numbers; show the Figma prototype | TODO |
| P0.2 | Test the customer prototype (F1–F5) with 10–15 consumers in two markets | TODO |
| P0.3 | Legal entity: Delaware company, registration under way (D-140). Then its EIN, a US business bank account and the Stripe account in its name; open the P0.5 accounts in the company's name; trademark search for "Veryheard" in the launch markets | IN PROGRESS |
| P0.4 | Lawyers: privacy notice, terms, DPA, sub-processors, DPIA, AI transparency, outreach rules per market (Q-016, Q-035) | TODO |
| P0.5 | Accounts: Apple Developer (organisation, D-U-N-S), Google Play Console, Google Cloud (Maps), Stripe, Cloudflare, Vercel Pro, Supabase Pro, Firebase (Q-007), Brevo with `mail.veryheard.com` authenticated (D-183), Sentry organisation in the US region (D-182), Meta business verification (Q-019), Codex (code review) | TODO |
| P0.6 | Choose AI providers per capability and sign DPAs (Q-037, D-134) | TODO |
| P0.7 | IP ownership: which entity owns Veryheard's IP and how existing work is assigned to it (Q-042, after D-140's registration); IP assignment for every contractor (Q-018) | TODO |
| P0.8 | Figma: remaining screens for M8–M12 states, including AI agents (A44 AI policy, A45, A46–A49, AI states of A02, A04, C30 and G03; `docs/design/figma-index/figma-brief.md` §15 step 9) | TODO |

**Gate**: at least 5 serious pilot commitments. M0–M2 may proceed during Phase 0.

## Phase 1 — First release (M0–M14)

See [V1 implementation handoffs](../v1-handoffs.md) for milestone interfaces, account timing and go-live evidence.
Each milestone file also has a *Handoff and sign-off* list: its open boxes are closed in the milestone's work-items PR,
or by Gordon where a box names him, before the first build item starts (a box may name a later point, such as go-live).
Customers and staff on phones use the web app (PWA) in Phase 1; the Flutter app is M25 in Phase 2 (D-176). Rows that
once said *web and Flutter* now build the web part only.

| Milestone | Goal | File |
|---|---|---|
| M0 | Foundation: monorepo, Supabase, Django on Vercel, web shells, contracts pipeline, CI/CD, security baseline | `m0.md` |
| M1 | Identity and tenancy | `m1.md` |
| M2 | Business profiles, links, QR, Google Maps, basic search | `m2.md` |
| M3 | Conversations and the chat core (layers, realtime, attachments) | `m3.md` |
| M4 | Cases, workflows, tasks, work mode | `m4.md` |
| M5 | SLA clocks, ETA, escalation | `m5.md` |
| M6 | Notifications (in-app, push, email) | `m6.md` |
| M7 | AI platform: gateway, providers, failover, pgvector, evals | `m7.md` |
| M8 | Veryheard AI for customers (Home, intake, photo, voice, companion, try before sign-in, reminders) | `m8.md` |
| M9 | Companies not on Veryheard: unclaimed profiles, outreach, claims | `m9.md` |
| M10 | Workspace operations, dashboard, Ask Veryheard AI for setup | `m10.md` |
| M11 | Channels (website widget, WhatsApp) and AI agents: a team of AI agents next to people, each with its own knowledge collections, tools, queues and autonomy, with agent review, hand-offs and message analysis (D-146–D-150, D-153–D-159) | `m11.md` |
| M12 | Billing with Stripe | `m12.md` |
| M13 | Platform console | `m13.md` |
| M14 | Privacy, security hardening and launch readiness | `m14.md` |

**Gate**: 5–10 active pilot companies with resolution improvement against their baseline.

## Phase 2 — Adoption (M25, M15–M19)

`m25.md` **Flutter app for iOS and Android, customer and work mode (built first, D-176)** ·
`m26.md` Business (B2B) customers in the same customer app (D-178) ·
`m15.md` Discovery and search · `m16.md` Analytics and quality · `m17.md` Knowledge-linked macros and the case companion from knowledge ·
`m18.md` Email channel and integrations with Odoo, Salesforce, Zoho and SAP (D-177) · `m19.md` Languages, translation and data regions.
**Gate**: returning customer use and self-service case tracking.

## Phase 3 — BPO (M20–M23)

`m20.md` Providers and grants · `m21.md` BPO inbox and workbench · `m22.md` Workforce and SLA command centre ·
`m23.md` QA, training, reporting, contracts. **Gate**: a BPO pilot with several willing client companies.

## Phase 4 — Beyond year 1

`m24.md`.

## Epics → milestones

| Epic (blueprint §16.1) | Milestones |
|---|---|
| E1 Identity and tenant roles | M1 |
| E2 Directory and verification | M2, M9, M13, M15 |
| E3 Messaging and threads | M3 |
| E4 Cases and workflows | M4 |
| E5 SLA and escalation | M5 |
| E6 Company admin and analytics | M10, M16 |
| E7 Integrations | M11, M18 |
| E8 Billing | M12 |
| E9 BPO delegation | M20–M23 |
| E10 Platform super admin | M1, M13 |
| E11 Data and privacy | M14 |
| E12 AI support assistant | M7, M8, M10, M11, M17 |
