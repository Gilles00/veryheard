# Billing and plans (Stripe, D-118)

Commercial model: `docs/product/plans-and-seats.md`. Integration details: `docs/architecture/integrations.md`
→ Stripe. Data: `docs/contracts/data/billing.md`. Runbook: `docs/delivery/runbooks/stripe.md`.

## 1. Objects

| Veryheard | Stripe | Rule |
|---|---|---|
| Organisation (company) | Customer (`metadata.org_id`) | Created at the first Checkout or when the trial starts **DEFAULT**; billing email and name entered by Owner/Finance |
| Plan version (`plan_versions`) | Product + Prices (one per currency, monthly and yearly) | Versioned; a new price = a new plan version; existing subscriptions keep theirs until migrated with notice |
| Subscription (`subscriptions`) | Subscription | Items: plan price (quantity 1) + extra seat price (quantity = paid seats beyond the included ones) |
| Usage (`usage_records`) | Billing Meter events | Meters: `ai_credits`, `external_messages`, `storage_gb`; sent hourly by `jobs.billing` with idempotency keys |
| Invoice (`invoices`, mirror) | Invoice | Stripe hosts the PDF; we store id, number, totals, status, hosted URL |
| Tax | Stripe Tax | Customer's address and tax id collected in Checkout; reverse charge where applicable |

## 2. Lifecycle

1. **Trial**: 7 days from company sign-up, the takeover of a profile or the accepted invitation (D-105, D-170), no card required **DEFAULT**;
   `subscriptions.status = trialing`, entitlements of Starter (or the invited plan).
2. **Upgrade**: Owner or Finance (`billing.portal`, `aal2`) opens Checkout (`POST /v1/orgs/{org}/billing/checkout`)
   → Stripe-hosted page → `checkout.session.completed` webhook → subscription active.
3. **Manage**: Customer Portal (`POST /v1/orgs/{org}/billing/portal`) for payment method, invoices, plan
   change and cancellation; changes arrive by webhook.
4. **Seats**: assigning or releasing a full seat updates the subscription quantity with proration
   (`proration_behavior = create_prorations` **DEFAULT**); collaborators within the free allowance cost nothing.
5. **Payment failure**: `invoice.payment_failed` → `past_due`; Stripe Smart Retries and dunning emails;
   in-app banner for Owner/Finance; after 14 days past due **DEFAULT** the organisation becomes `restricted`:
   read and reply to existing conversations and cases continue (customers are never cut off mid-case),
   configuration, new channels, exports and AI assist stop until paid.
6. **End of trial without paying**: D-076 — the company can still read and reply to cases that reached it
   through claims; everything else needs a plan.
7. **Cancellation**: at period end; data kept per retention (90 days after termination **DEFAULT**), export
   available to the Owner.

## 3. Entitlements

- Entitlements (limits and features per plan) are computed in SQL from the mirrored subscription
  (`private.entitlements(org_id)`), never from the client, and checked by commands (`PLAN_LIMIT`).
- Stripe is the source of truth for **payment state**; Veryheard is the source of truth for **seats in use
  and usage**; a nightly reconciliation job compares both and alerts on drift.

## 4. Rules

- No card data ever reaches Veryheard; Stripe.js loads only on billing pages (CSP allow-list).
- Every Stripe API call has an idempotency key; webhooks are processed idempotently by event id.
- Pin the Stripe API version in code and on the webhook endpoint; upgrade deliberately
  (`docs/delivery/runbooks/stripe.md`).
- Test mode until the Delaware company (D-140) is registered and its Stripe account is approved for live payments; production keys only in the `production` environment.
- Mobile apps show no prices and no purchase links (D-132); the workspace on the web is the only place to buy.
- Plan changes, credits and refunds by platform finance are audited; bulk changes need four-eyes (S06).
- AI calls that run on a company's own provider key (D-179) use no AI credits and are never sent to the
  `ai_credits` meter (`ai_runs.billed_to = org_key`); the provider bills the company. Own keys never change
  entitlements, live-agent limits or the restricted state.
- Prices shown include the currency code and, where required, tax wording per market.
