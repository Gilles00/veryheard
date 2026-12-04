# Data: billing (M12, Stripe)

Rules: `docs/features/billing-and-plans/README.md`.

## Tables

- `plans`: `key`; `plan_versions`: `plan_id`, `version`, `currency`, `price_minor`, `included_full_seats`,
  `extra_seat_price_minor`, `entitlements jsonb`, `status`, `effective_from`.
- `subscriptions` (tenant): `plan_version_id`, `status` (`trialing`, `active`, `past_due`, `cancelled`),
  `period_start`, `period_end`, `provider_ref?`.
- `seat_assignments` (tenant): `membership_id`, `seat_type`, `from`, `to?`.
- `usage_records` (tenant): `meter` (`ai_credits`, `messages_external`, `storage_gb`), `quantity`, `period`.
- `invoices` (tenant, M12), `private.payment_events` (M12).

## Stripe tables and columns (D-118)

- `plan_versions`: `stripe_product_id`, `stripe_prices jsonb` (per currency and interval: price ids for the plan
  and the extra seat), `ai_credits_included`, `storage_gb_included`, `collaborators_free`.
- `billing_customers` (tenant, one per organisation): `stripe_customer_id` (unique), `billing_email`,
  `billing_name`, `country_code`, `tax_ids jsonb` (as returned by Stripe), `livemode`.
- `subscriptions`: `stripe_subscription_id` (unique), `status subscription_status`, `currency`,
  `interval billing_interval`, `trial_ends_at`, `current_period_start`, `current_period_end`,
  `cancel_at_period_end`, `past_due_since`, `restricted_at`, `livemode`, `stripe_updated_at` (ignore older
  events).
- `invoices` (tenant, mirror): `stripe_invoice_id` (unique), `number`, `status`, `total_minor`, `tax_minor`,
  `currency`, `hosted_invoice_url`, `period_start`, `period_end`, `paid_at`.
- `usage_records`: `meter usage_meter`, `quantity numeric`, `period_start`, `reported_to_stripe_at`,
  `stripe_meter_event_id` (idempotency).
- `private.entitlements(org_id) → jsonb`: plan limits and features from the mirrored subscription; used by
  commands (`PLAN_LIMIT`, `PAYMENT_REQUIRED`).
- RLS: members with `billing.view` read their organisation's billing rows; writes only by `jobs.billing`
  (system functions) and billing commands.
