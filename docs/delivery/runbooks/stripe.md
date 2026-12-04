# Stripe (D-118)

## Accounts and modes

- The Stripe account belongs to the Delaware company (D-140). Live mode needs its registration documents, its EIN
  and a US business bank account for payouts; Gordon completes Stripe's business verification.
- Test mode everywhere until then. Staging always uses test mode; production switches to live only after M14.6
  sign-off.
- Team members with 2FA; restricted API keys where possible (the API needs: Customers, Checkout Sessions, Billing
  Portal, Subscriptions, Prices/Products read, Billing Meter events, Invoices read, Tax settings read).

## Catalogue

Products and prices are created from `plan_versions` by a management command (`uv run manage.py stripe_sync_plans`),
never by hand: one product per plan, one recurring price per currency and interval for the plan and for the extra
seat; metadata `plan_key`, `plan_version`. Meters: `ai_credits`, `external_messages`, `storage_gb`.

## Webhooks

Endpoint `https://<supabase-ref>.functions.supabase.co/webhook-ingest/stripe` per environment, events listed in
`docs/architecture/integrations.md` → Stripe, API version pinned to the version the SDK uses. Secret in GitHub
Environments → Supabase function secrets. Test with the Stripe CLI (`stripe listen --forward-to …`) against dev only.

## Upgrading the API version

1. Read the changelog between the pinned and target versions.
2. Bump the SDK (respecting the cooldown), set `STRIPE_API_VERSION`, run the billing test suite with recorded
   fixtures and a live test-mode run.
3. Create a new webhook endpoint with the new version in staging; switch; delete the old one after a quiet day.
4. Repeat in production with approval.

## Checks before live mode

Tax registrations for the launch markets (Q-032), Stripe Tax on, customer emails and invoice branding, dunning
emails, Customer Portal configuration (allowed plan changes, cancellation at period end), refund policy text,
reconciliation job green for a week in staging.
