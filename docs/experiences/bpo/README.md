# BPO workspace (Phase 3)

Not built before Phase 3 (M20–M23). Figma: page 26 *BPO workspace (Phase 3)*, every screen below plus the company side
(A10, A15 *BPO delegation*) and the dialogs each action opens (`docs/design/figma-index/screens/26-bpo-workspace.md`). Written now so earlier milestones leave room for it: the
`private.grant_allows()` helper exists from M1 (returning false), every command calls `private.can_act()`,
messages carry `acting_provider_org_id`, and queues are the unit of delegation.

## 1. Model

- A BPO is an organisation of kind `bpo` with its own members, roles and settings (provider roles:
  `bpo_owner`, `bpo_admin`, `bpo_supervisor`, `bpo_agent`, `qa_reviewer`; provider permissions `bpo.work`,
  `bpo.clients.view`, `bpo.workforce.manage`, `bpo.qa.review`, `bpo.contracts.manage`, `bpo.billing.manage`,
  `bpo.settings.manage`, `bpo.reports.view`).
- A client company creates a **delegation grant** (docs/experiences/bpo/README.md): queues, channels, case types, actions, dates,
  contacts, approver. The provider accepts it and allocates agents. Revocation is immediate.
- Providers are approved by Veryheard first (console S05) and appear in the company's partner directory (A10).

## Delegation grants

A grant row records: client org, provider org, permitted queues, channels and case types, permitted actions
(a subset of §4.1, never configuration permissions unless explicitly granted), start and end, client contact,
provider contact, approving user, status, and revocation details. Rules:

1. Every read and write on client data checks: active provider membership with `bpo.work`, the agent allocated
   to the grant, the grant active now, the object inside the grant's scope, the action inside its actions.
2. A grant adds to the agent's own provider role; it never replaces it.
3. Revocation or expiry takes effect on the next request (no cached access); realtime subscriptions to client
   topics are refused after it.
4. Customers see the client's brand and the agent's display name; the provider's attribution is internal.
5. Client data never joins across clients in provider views; cross-client dashboards use aggregates only.

## 2. Client context (D-030)

- URLs `/o/<provider>/c/<client>/…`; one client per request; a **client context bar** fixed at the top of every
  client-scoped screen: client logo and name, grant end date, and a distinct colour band per client chosen by the
  provider (not the client's brand colour, so the agent always sees which client they are in).
- Switching client is an explicit action (B02 switcher) that clears drafts after confirmation; a draft never
  carries into another client. Components: `BPO/ClientContextBar` and `BPO/Sidebar` on page 03.
- Replies go out under the client's identity (brand and channel); the agent's display name is shown, and the
  provider is recorded internally.

## BPO in the case flow

Delegated queues are worked by BPO agents inside their grant (docs/experiences/bpo/README.md). Customers see the client's brand.
A BPO agent can be a case owner when the grant includes `cases.own`; handing a case back to the client
(`transfer_case_to_client`) sets a client queue and is logged. Grant revocation unassigns the provider's open
cases into the client's fallback queue and notifies the client's supervisors.

## 3. Screens

| ID | Screen | Purpose | Key rules |
|---|---|---|---|
| B01 | Portfolio dashboard | Delivery picture across authorised clients: client cards, agents active, open and aged cases, SLA by client, breaches, QA sample, utilisation | Aggregates only across clients; no joined client records |
| B02 | Client workspaces | Client switcher, contract dates, grants, channels, escalation contacts, configuration status; accept or relinquish a grant | Cannot change client SLAs, delete client data or alter verification unless explicitly delegated |
| B03 | Shared operations inbox | The company inbox (A02) inside one client context, limited to delegated queues; hand-off to client or BPO supervisor | Hard client context; impossible to send into another client's conversation |
| B04 | Case workbench | Delegated cases: progress permitted stages, forward to the client owner (`transfer_case_to_client`), request missing data, propose resolutions | Client keeps final authority where the grant says so |
| B05 | Workforce, shifts & skills | Roster, skills, client eligibility, time-zone schedules, capacity, absences, coverage | Roster is provider-owned; clients see only agreed views |
| B06 | SLA command centre | Client SLA obligations, at-risk queue, escalation maps, coverage vs demand, breach reasons; notify or escalate to the client, rebalance inside grants | Provider cannot edit the client's SLA policy |
| B07 | QA & coaching | Review samples, scorecards, audits, coaching notes, appeals, calibration | Sensitive content only to assigned reviewers |
| B08 | Knowledge & training | Client-approved playbooks and macros, quizzes, acknowledgements | Client material never reused for another client |
| B09 | Client reporting & contracts | Contract SLAs, seats, quality scores, staffing logs, agreed KPIs, approved invoices, service credits | Only clients with active commercial access |
| B10 | Provider settings | Identity, contacts, teams, roles, calendars, notifications, invoice profile, delegation logs, security attestation; enforce MFA | Provider admin is never a platform admin |

## 4. Billing

BPO pooled seats are licensed either to the provider or allocated by the client under one contract; the billing
engine prevents counting the same person twice (`seat_type = bpo_pooled`, one active assignment per grant).

## 5. Before building (decide in Phase 2)

Which party pays by default; whether providers can be discovered by companies (not before Phase 4); minimum
security attestation for providers; whether QA reviewers may be client staff.
