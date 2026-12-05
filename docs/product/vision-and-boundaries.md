# Vision and boundaries

## 1. Purpose

Veryheard lets customers **reach any business, talk naturally and track issues to resolution**. It lets
businesses, and the BPO teams they authorise, **turn those conversations into owned, measured work**.

Veryheard is not a shared inbox. It is an accountable resolution system: it converts conversations into
cases, gives each case one owner, coordinates work across departments, enforces service targets, tells the
customer what is happening, and records what actually solved the problem. The customer sees a familiar chat
with an AI that does the legwork; the company sees the machinery.

- Long-term category: **Customer Resolution Network** (D-001).
- What we sell first: **workflow-based customer support SaaS** for companies. The customer app is free.
- Who we promote to: **companies only** (D-151). The company side (how an organisation solves its customers'
  issues, with Veryheard AI built into its support) is the product we market. The customer app is the channel
  companies send their customers to, and it exists to make companies choose and keep Veryheard.
- How customers arrive: **a company tells them to reach it on Veryheard**: its link, QR code, website chat,
  receipts, emails, WhatsApp and phone line (the *Reach us on Veryheard* kit, D-005, D-151).
- Front door inside the app: **Veryheard AI** on Home (D-081, D-089): describe the problem once; it finds the
  company and drafts the case. Raising cases with companies not on Veryheard yet (D-069) is not promoted to
  consumers; its role is Q-044.
- Brand: **Veryheard**, `veryheard.com` (D-062); no other name or codename is used (D-139).
- Operator: Veryheard, a Delaware company; registration is under way (D-140).
- Markets: **global first, Uganda last** (D-117). Currency, tax, language, telephony and law are per market,
  never hard-coded (`markets-and-compliance.md`).
- Non-negotiable: security and privacy by design; customers give only an email and a name (D-095).

### The single strategic test

A company pays because Veryheard makes it better at resolving customer issues; customers use it when a company
sends them because it is the easiest way to reach that company and follow progress; BPOs adopt because they can
deliver and prove service quality. The company is the one we sell to (D-151): the customer side succeeds when it
makes companies adopt, use and keep Veryheard. If one of the three is weak, validate it before expanding the
product.

## 2. Product principles (non-negotiable)

1. Conversations are not cases. Several messages can belong to one case; one conversation can hold many cases.
2. Every case has one accountable owner, even when several teams contribute.
3. Customer-visible updates are published on purpose; internal notes stay internal (D-014).
4. Every company has isolated data, its own workflows and verified identity (D-013).
5. Existing channels (WhatsApp, email, website) stay valid entry points during adoption.
6. BPO access is delegated, time-bound, audited and limited to the authorised client and queues (D-030).
7. Estimated resolution times are rules-based, never invented (D-018).
8. Pricing measures real operational value, not the number of occasional collaborators.
9. AI-first, not AI-only: the AI proposes, people confirm, every AI screen has a manual way out (D-072).
10. Collect the minimum: no customer phone, date of birth, address or stored location (D-095).

## 3. Surfaces

| Surface | Code | Design source | Users |
|---|---|---|---|
| Customer app, web / PWA | `apps/customer` | Figma pages 10–11 (`docs/design/figma-index/screen-inventory.md`) | Consumers; staff in work mode |
| Customer app, Flutter (iOS, Android), Phase 2 (D-176) | `apps/mobile` (D-141) | Same Figma screens | Consumers; staff in work mode (A30–A34) |
| Website widget | `apps/customer` (embed + pages) | Figma page 12 (G01–G05) | Website visitors, guests |
| Company workspace | `apps/workspace` | Figma page 20 (A00–A43) | Agents, supervisors, collaborators, admins, finance |
| BPO workspace (Phase 3) | `apps/workspace` | Spec `docs/experiences/bpo/README.md` | BPO owners, supervisors, agents, QA |
| Platform console | `apps/console` | Spec `docs/experiences/platform-console/README.md` | Veryheard staff |
| Business API | `apps/api` (Django) | `docs/contracts/http/` | All clients |
| Database, auth, realtime, storage | `supabase/` | `docs/contracts/data/` | The API and clients (Auth, Realtime, Storage only) |

## 4. Four product boundaries (D-002)

| Boundary | Owns | Does not own |
|---|---|---|
| Customer app | Customer profile, discovery and pins, conversations, customer-visible cases, documents and feedback, personal settings | Internal notes, rosters, SLA configuration, agent analytics |
| Company workspace | The company's support operations: teams, channels, conversations, cases, tasks, workflows, SLAs, reports, billing, settings | Global verification policy, platform price list, other companies' data |
| BPO workspace | Provider workforce, client portfolio, delegated queues, QA, staffing, provider reporting | The client's customer data, the client's policies, platform security |
| Shared platform | Identity, organisation registry, tenant boundaries, messaging and case primitives, permissions, events, billing meter, trust, audit, search, APIs | Day-to-day case decisions of any company |
| Platform console | Governance, safety, verification, entitlements, operations, platform metrics, support-access governance | Routine reading of conversations, cases or attachments (D-029) |

### Separation rules

1. A consumer account is a platform identity. Staff access comes from organisation memberships with roles.
   One person may hold several memberships; their data never merges (D-028).
2. Each company owns its tenant records. Shared services keep only the indices and aggregates needed for
   discovery and operations.
3. BPOs are independently registered provider organisations. Client access is an explicit grant; revoking it
   removes access immediately.
4. A customer's history across companies is visible to the customer, not to the companies.
5. Cross-company collaboration on a case is opt-in, purpose-limited and approved by every data owner (not in MVP).
6. Platform staff use restricted tooling with just-in-time approval for sensitive access, fully audited.
