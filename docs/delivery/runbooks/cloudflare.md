# Cloudflare (D-120)

## DNS for `veryheard.com`

| Record | Value | Proxy |
|---|---|---|
| `@`, `www`, `work`, `api`, `staging`, `work.staging`, `api.staging`, `console.staging` | Vercel targets shown in each project's Domains page | **DNS-only** (grey) |
| `console` | Vercel target | **Proxied** (orange) — Cloudflare Access in front; SSL mode Full (strict) |
| `mail` (sending domain) | Brevo's domain-authentication records (verification TXT and DKIM), as Brevo → Senders & domains shows them (D-183) | DNS-only |
| `status` | Status page provider | DNS-only |
| `CAA` | Allow only the CAs Vercel and Cloudflare use (check current lists) + `iodef` to security@ | — |
| `TXT` SPF, DKIM (`*._domainkey`), DMARC (`_dmarc`: start `p=none` with reports, move to `p=reject`), MTA-STS (`_mta-sts`) and TLS-RPT | Brevo for `mail` (D-183); Email Routing's records for the root | — |

Enable **DNSSEC** (registrar on Cloudflare). Lock the domain and turn on registrar notifications.

## Turnstile

One widget per app and environment (customer web, workspace claim pages, widget, mobile apps); mode Managed (mostly
invisible); hostnames restricted; the secret goes to Django (`TURNSTILE_SECRET_KEY`) and to Supabase Auth's CAPTCHA
setting. Server-side verification always checks `success`, `hostname`/app and the action name.

## Access (console)

Zero Trust application for `console.veryheard.com` and `console.staging.veryheard.com`: allow only named Veryheard
staff emails with a hardware key or TOTP at the identity provider; session 8 hours; this is in addition to the
console's own sign-in with MFA.

## R2 backups

Bucket `veryheard-backups-prod` (and `-staging`): encryption on, object lock (retention 35 days for dailies, 12 months
for monthlies), lifecycle rules, an access key scoped to that bucket only (GitHub Environment `backup`).

## Email Routing (D-120, D-183)

`security@`, `privacy@`, `support@` → the right inboxes; catch-all off. Email Routing only receives; everything
Veryheard sends goes through Brevo from `mail.veryheard.com`, with replies to `support@` **DEFAULT**.
Before any staging or production email, run the sender-domain check in
`docs/delivery/work-items/m1/M1.3c-me-endpoints-auth-setup.md` (Brevo authentication, DNS from two resolvers, DKIM and
DMARC pass at Gmail and Outlook, webhook token) and record here what Brevo allows for open and click tracking.
