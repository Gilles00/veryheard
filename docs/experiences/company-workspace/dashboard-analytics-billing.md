# Workspace: dashboard, analytics and billing

Rules: `docs/features/reporting/README.md`, `docs/features/billing-and-plans/README.md`.

## A01 Dashboard `/o/[org]` (M10; metrics M16)

KPI cards: open cases, unassigned, at risk, breached, median first response, median resolution, CSAT,
customer-confirmed resolution, agents online. Filters: period, branch, channel, queue. Each rate shows its
definition (`docs/features/reporting/README.md`), comparison period and sample size. At-risk list (case, queue, owner, time
left), supervisor actions (reassign, acknowledge escalation), queue volume chart, case-age histogram, top root
causes. Scope: only branches and queues the member may see.

## A12 Analytics & Quality `/o/[org]/analytics` (M16)

Volume by type and channel, response and resolution distributions, SLA attainment, backlog age, reopen rate,
first-contact resolution, CSAT, root causes, agent workload adjusted for complexity (no raw ticket-count
rankings); scheduled reports; every chart can show the cases behind it.
**Quality** tab (M11, D-160): the company's QA checklist (criteria, queues and case types, sample size) and the QA
reviewer's results by queue, channel, case type and AI agent, each linking to the conversations and the messages
behind every score; supervisors *Confirm* or *Dispute* a finding. Never by person: no per-staff scores, rankings or
comparisons (EU AI Act Annex III; legal review per market before any per-person use).

## A14 Billing & Usage `/o/[org]/billing` (M12)

Plan, seats in use by type, projected charge, usage meters, invoices, payment method (M12), alerts. Finance and
owner only.

## A14 with Stripe (D-118)

- **Plan card**: current plan, status (trialing with days left, active, past due, restricted), renewal date,
  currency; *Change plan* and *Upgrade* open Stripe Checkout; *Manage billing* opens the Customer Portal.
  Both need `billing.portal` and `aal2`.
- **Seats**: full seats in use / included / paid extra; collaborators within the free allowance; releasing a
  seat shows the proration effect before confirming.
- **Usage**: AI credits, external messages and storage this period against plan allowances, with the overage
  price. The AI credits line adds what happens when they run out: "Then: your own providers" or "Then: your team
  only" with *Add your own AI provider* (A59, D-179); calls on the company's own keys are shown apart and never
  counted as credits.
- **Invoices**: list mirrored from Stripe (number, date, total with tax, status) opening Stripe's hosted page.
- **Banners**: trial ending in 3 days, payment failed, restricted (what still works and what is paused).
- Nothing in A14 is shown in the mobile apps (D-132).
