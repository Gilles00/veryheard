# Cloudflare (D-120)

## DNS for `veryheard.com`

Registrar and DNS are Cloudflare (nameservers `aldo` and `heidi.ns.cloudflare.com`). Gordon adds the records in
**DNS → Records** and writes the date under *Applied*; the agent then runs the checks below and records them.

| Name | Type | Value | Proxy | When |
|---|---|---|---|---|
| `@` | `A` | The address in `veryheard-customer` → Settings → Domains (Vercel gives each project its own; never copy one from another project) | DNS only | With production (M0.10) |
| `www` | `CNAME` | The target in `veryheard-customer` → Settings → Domains; Vercel redirects `www` to the apex | DNS only | With production |
| `work` | `CNAME` | The target in `veryheard-workspace` → Settings → Domains | DNS only | With production |
| `api` | `CNAME` | The target in `veryheard-api` → Settings → Domains | DNS only | With production |
| `console` | `CNAME` | The target in `veryheard-console` → Settings → Domains | **Proxied**; SSL/TLS mode Full (strict); Access in front | With production |
| `staging`, `work.staging`, `api.staging`, `console.staging` | — | **Not added** while D-230 keeps the apps off staging: a record pointing at nothing invites a subdomain takeover | — | When D-230 changes |
| `mail` | `TXT` | Brevo's verification and DKIM records, as Brevo → Senders & domains shows them (D-183) | DNS only | M1.3c |
| `status` | `CNAME` | The status page provider's target | DNS only | Q-041 (M14.4) |
| `@` | `CAA` | `0 issue "letsencrypt.org"` and `0 iodef "mailto:security@veryheard.com"` | — | Now |
| `@` | `MX` and `TXT` (SPF `v=spf1 include:_spf.mx.cloudflare.net ~all`) | Added by **Email Routing** when it is turned on (below) | — | Now: `security@` is the `security.txt` contact |
| `_dmarc` | `TXT` | `v=DMARC1; p=none; rua=mailto:<the address Cloudflare's DMARC Management gives>` — **placeholder**; `p=reject` after a month of clean reports (D-120) | — | Now |
| `*._domainkey` | `TXT` | None for the root, which sends nothing; Brevo's DKIM lives under `mail` | — | M1.3c |
| `_mta-sts`, `_smtp._tls` | `TXT` | MTA-STS and TLS-RPT: **placeholders** until the root receives mail it cannot lose | — | Later |

No `AAAA` records for Vercel hosts (Vercel serves custom domains over IPv4 only). Vercel issues its certificates
through Let's Encrypt, hence the CAA `issue`. Once any CAA record exists and Universal SSL is on, Cloudflare adds
its own CAs itself (`pki.goog`, `letsencrypt.org`, `ssl.com`, `sectigo.com`) for the proxied console; no
`issuewild` is set, so the same list covers Cloudflare's wildcard edge certificate. Lists checked 2026-12-29 in
Vercel's and Cloudflare's docs; re-check them before changing CAA.

**DNSSEC**: DNS → Settings → *Enable DNSSEC*; with Cloudflare as registrar the DS record is published for us. Keep
the registrar lock (`clientTransferProhibited`) and turn on registrar notifications.

### Checks (agent, after each change)

```sh
for r in 1.1.1.1 8.8.8.8; do
  dig +short DS veryheard.com @$r            # one DS record
  dig +dnssec +noall +comments SOA veryheard.com @$r | grep flags   # flags include "ad"
  dig +short CAA veryheard.com @$r           # letsencrypt.org, iodef, and Cloudflare's CAs
done
```

### Applied

| Date | What | Checked from 1.1.1.1 and 8.8.8.8 |
|---|---|---|
| 2026-12-29 | Baseline before M0.9c: nameservers on Cloudflare, registrar lock on; no host records | No DS, no `ad` flag, no CAA |

## Turnstile (D-120, D-238)

One widget per environment, mode **Managed**; every app of that environment uses it and names its action (for
example `sign-in`, `claim`, `widget-guest`), and the API checks `success`, the hostname and the action.

| Widget | Hostnames | Site key goes to | Secret goes to |
|---|---|---|---|
| `veryheard-production` | `veryheard.com`, `work.veryheard.com` (the mobile apps' entry with M14) | `NEXT_PUBLIC_TURNSTILE_SITE_KEY` in the web projects' Production | `TURNSTILE_SECRET_KEY` in `veryheard-api` Production (Sensitive); Supabase `veryheard-prod` → Auth → CAPTCHA protection (Turnstile) |
| `veryheard-staging` | `staging.veryheard.com`, `work.staging.veryheard.com` (added when D-230 changes) | The web projects' Preview | `veryheard-api` Preview; Supabase `veryheard-staging` |
| — (development, CI, tests) | — | Cloudflare's test site keys (`1x00000000000000000000AA` passes, `2x00000000000000000000AB` fails) | Test secrets (`1x0000000000000000000000000000000AA` passes) |

Previews run on `*.vercel.app` addresses that the staging widget does not list, so a preview's Turnstile fails by
design; flows behind Turnstile are tested with the test keys until staging runs the apps. The first widget is
created with the first page that needs it (M1.3).

## Access (console)

Zero Trust application for `console.veryheard.com` and `console.staging.veryheard.com`: allow only named Veryheard
staff emails with a hardware key or TOTP at the identity provider; session 8 hours; this is in addition to the
console's own sign-in with MFA.

## R2 backups

Bucket `veryheard-backups-prod` (and `-staging`): encryption on, object lock (retention 35 days for dailies, 12 months
for monthlies), lifecycle rules, an access key scoped to that bucket only (GitHub Environment `backup`).

## Email Routing (D-120, D-183)

`security@`, `privacy@`, `support@` → the right inboxes; catch-all off. `security@` first: `security.txt` names it
(M0.9c). Email Routing only receives; everything
Veryheard sends goes through Brevo from `mail.veryheard.com`, with replies to `support@` **DEFAULT**.
Before any staging or production email, run the sender-domain check in
`docs/delivery/work-items/m1/M1.3c-me-endpoints-auth-setup.md` (Brevo authentication, DNS from two resolvers, DKIM and
DMARC pass at Gmail and Outlook, webhook token) and record here what Brevo allows for open and click tracking.
