# Plans and seats

Commercial model. How it is billed (Stripe objects, trials, proration, dunning, entitlements):
`docs/features/billing-and-plans/README.md`.

## Plans (hypothesis, not a price list)

Planning assumptions for customer interviews (blueprint §12). Not validated; change freely through a
decision. Prices in USD; GBP and EUR prices are set in Stripe per plan version (D-117).

| Plan | USD / month | Full-agent seats included | Extra seat | Includes |
|---|---|---|---|---|
| Starter | 39 | 3 | 10 | Inbox, basic cases, standard workflows, notifications, Veryheard link and QR, widget |
| Growth | 99 | 8 | 12 | Advanced SLA and escalation, analytics, WhatsApp and email channels, integrations, Veryheard AI for the company: up to 3 live customer-facing AI agents (D-158) answering with agent review, hand-offs, message analysis (D-146, D-153) and a Copilot for staff |
| Scale | 299 | 20 | 15 | Multi-branch operations, custom roles, BPO delegation, QA reporting, up to 10 live customer-facing AI agents, higher AI credits |
| Enterprise | Custom | Negotiated | Volume | SSO, governance, data-residency options (Q-034), custom integrations, premium support |

Companies start with a **7-day free trial** (D-105) from company sign-up, the takeover of a profile, or accepting the
invitation (D-170). After
it, without a paid plan, a company can still read and reply to the cases that reached it through claims
(D-076 **DEFAULT**).

## Seat types

- **Full agent**: public replies, case ownership, queue work. Paid seat.
- **Supervisor / admin**: full operational rights as authorised; billed as a full seat when active in operations.
- **Collaborator / approver**: internal tasks only, no inbox. Free allowance (5 per organisation **DEFAULT**),
  then low-cost.
- **BPO pooled agent**: licensed to the provider or allocated by a client under one contract; never billed twice.
- **AI agent** (D-153, D-158): not a seat. Live customer-facing AI agents per plan **DEFAULT**: Growth 3, Scale 10,
  Enterprise by contract, trial 3, Starter none (Q-046); team-facing agents (Copilot) do not count. Their work is metered as AI credits, with an optional cap per agent.
- AI credits, extra external messaging, onboarding and custom integrations: metered or contractual add-ons,
  shown up front. A company may instead bring its own AI provider keys for when credits run out (D-179); those
  calls are billed by the provider, and Veryheard charges no fee for them (D-180).
- Billing counts active entitled seats per billing cycle, with proration, seat release and deactivation rules.

## Out of scope for plans

No charges to customers (consumers). No payments between customers and companies (D-006). No purchase inside
the mobile apps (D-132).
