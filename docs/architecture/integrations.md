# Integrations

Every third party, what it is used for, where the code lives, what data it receives, and how it fails.
Every provider that receives personal data needs a DPA and an entry in the public sub-processor list before
it gets production traffic (Q-016). Secrets: `docs/architecture/environments-and-config.md`.

## Stripe (payments, D-118)

| | |
|---|---|
| Used for | Company subscriptions (plan + per-seat quantity), 7-day trial, Checkout, Customer Portal, invoices, Stripe Tax, Billing Meters (AI credits, external messages), dunning |
| Code | `apps/api/veryheard/integrations/stripe/` (server SDK `stripe` for Python, API version pinned in settings and on the webhook endpoint); web: Stripe.js only on the billing pages of `apps/workspace` |
| Data sent | Organisation id, billing email and name, country and tax ids the company enters, seat counts, usage quantities. Never customer (consumer) data |
| Webhooks | `webhook-ingest/stripe` → `inbox` → `jobs.billing`; events handled: `checkout.session.completed`, `customer.subscription.created/updated/deleted`, `invoice.paid`, `invoice.payment_failed`, `invoice.finalized`, `customer.updated`, `entitlements.active_entitlement_summary.updated` (if used) |
| Rules | Stripe is the source of truth for payment state; `app.subscriptions` mirrors it; entitlements are computed in SQL from the mirrored state; every Stripe call has an idempotency key; test mode until the company's Stripe account is live (D-140); no in-app purchases in mobile apps (D-132) |
| Failure | Checkout unavailable → clear message, retry; webhook delays → state converges from the next event or a nightly reconciliation job (`jobs.billing.reconcile`) |

Details: `docs/features/billing-and-plans/README.md`, `docs/delivery/runbooks/stripe.md`.

## Google Maps Platform (D-119)

| | |
|---|---|
| Used for | Address and place autocomplete (branches, unclaimed companies), Place Details for business lookup assistance, Geocoding, map display on company profiles and field tasks, distance sorting in search |
| APIs | Places API (New) (Autocomplete, Text Search, Place Details with field masks), Geocoding API, Maps JavaScript API, Maps SDK for Android/iOS via `google_maps_flutter`, Maps Static API |
| Code | Server: `apps/api/veryheard/integrations/maps/` (server key); web: `@vis.gl/react-google-maps` with a browser key; Flutter: `google_maps_flutter` with platform keys |
| Keys | Separate keys per platform and environment, each restricted by application (referrers, Android package + SHA-1, iOS bundle id) and by API; server key API-restricted; quotas and budget alerts per key |
| Data sent | Search text and, only with a search, the device's approximate location (never stored, D-095); business names and areas |
| Rules | Field masks always (cost and data minimisation); session tokens for Autocomplete; store `place_id` only (coordinates ≤ 30 days); show Google attribution where Places content appears; Places phone/website become stored contact points only after independent confirmation |
| Failure | Fall back to manual address entry and text search over our own profiles |

Details: `docs/features/maps-and-location/README.md`, `docs/delivery/runbooks/google-maps.md`.

## Cloudflare (D-120)

DNS + DNSSEC + CAA for `veryheard.com` (Vercel hosts DNS-only); Turnstile (site keys per app and
environment; secret in Django and in Supabase Auth's CAPTCHA settings); Access for the console; R2 bucket
`veryheard-backups-<env>` (encrypted, object lock, lifecycle 35 days daily / 12 months monthly); Email Routing
for role addresses; SPF/DKIM/DMARC/MTA-STS records. Runbook: `docs/delivery/runbooks/cloudflare.md`.

## AI providers (D-121, D-134)

Candidates: Anthropic, OpenAI, Google (Gemini), Mistral; search providers for `web_lookup`; speech-to-text
providers; voice-agent providers (market-gated). Two or more per capability. Code:
`apps/api/veryheard/ai/providers/`. Data sent: redacted content per capability. Failure: route failover,
circuit breakers, kill switches (`docs/architecture/ai-platform.md`).

## Email (D-183: Brevo sends, Cloudflare Email Routing receives)

**Brevo** sends transactional email: customer sign-in codes and other Supabase Auth emails (through the Supabase
**Send Email Hook** → `auth-send-email` edge function → Brevo's transactional API, so emails are branded and
localised), notifications, staff invitations, two-step and recovery codes, security notices and outreach emails to
businesses (D-127). One API key per cloud environment; local runs and CI use the Supabase stack's mail catcher.
Sending domain `mail.veryheard.com`, authenticated in Brevo, with DKIM and DMARC; no tracking pixels or rewritten
links. Bounces, blocks and complaints arrive on a Brevo transactional webhook at `webhook-ingest/email`; Brevo signs
no webhooks, so the route checks the webhook's bearer token (constant time) and Brevo's IP ranges (D-183).
**Cloudflare Email Routing** receives mail for `security@`, `privacy@` and `support@` (D-120). The inbound email
channel for companies (M18) is decided with M18. Code: `apps/api/veryheard/integrations/email/` and
`supabase/functions/auth-send-email/`.

## Push notifications (Q-007)

FCM for Android and iOS (APNs key uploaded to Firebase) and Web Push (VAPID) for the PWA. Payloads carry ids
and a short neutral title; work-mode and sensitive pushes carry no message or note text (D-102). Code:
`apps/api/veryheard/integrations/push/`. Device tokens in `app.push_devices`; invalid tokens removed on the
provider's response.

## SMS and voice (Q-005, Q-035, D-127)

Only to reach **businesses** (never customers). Off in every market until legal sign-off. When enabled:
two providers each (D-074), local sender numbers, STOP/opt-out handling into `notice_opt_outs`, caps and
business hours enforced in `jobs.outreach`. Code: `apps/api/veryheard/integrations/{sms,voice}/`.

## WhatsApp Business (Q-019, M11)

Meta WhatsApp Cloud API through Embedded Signup (companies connect their own numbers) or a BSP. Tokens per
company in Vault (D-023). Inbound via `webhook-ingest/meta`; outbound via `jobs.outbound`; templates and the
customer-service window enforced in `app.agent_reply`.

## Error monitoring (D-182)

Sentry with the US data storage location (organisation region fixed at creation; DSNs on `o<id>.ingest.us.sentry.io`)
in Django, Next.js, edge functions and, from M25.1, Flutter, with PII scrubbing (`send_default_pii = False`,
before-send scrubbers for bodies, emails, phones, tokens), release tracking and source maps uploaded from CI.

## Supabase (platform)

Auth (Apple, Google, email OTP, anonymous with Turnstile, TOTP MFA, asymmetric JWT keys), Postgres,
Realtime, Storage, Queues, Cron, Vault, edge functions, pgvector. Plan: Pro on staging and production
(daily backups, PITR add-on on production). Runbook: `docs/delivery/runbooks/supabase.md`.

## Vercel (platform)

Projects: `veryheard-api` (Django), `veryheard-customer`, `veryheard-workspace`, `veryheard-console`; region
`cdg1`; Firewall rules; Cron for consumer safety nets; previews per PR on preview domains. Runbook:
`docs/delivery/runbooks/vercel.md`.
