# Security policy

## Reporting a vulnerability

Email **security@veryheard.com** (routed by Cloudflare Email Routing to the security owner) with a
description, steps to reproduce and the impact you expect. Please do not open a public issue, do not access
data that is not yours, and stop as soon as you can show the problem.

We acknowledge reports within 3 business days and keep you informed until the fix ships. We do not take
legal action against good-faith research that follows this policy. `https://veryheard.com/.well-known/security.txt`
carries the same contact (served by `apps/customer`, created in M0).

## Scope

In scope: `veryheard.com` and its subdomains, the Veryheard iOS and Android apps, the website widget, and the
`/v1` API. Out of scope: denial-of-service and load tests, social engineering of staff or customers, physical
attacks, spam or rate-limit findings without a security impact, reports from automated scanners without a working
proof, and third-party services (Supabase, Vercel, Stripe, Cloudflare) except where our configuration is at fault.
Use test accounts you create yourself; never access, change or keep another person's data.

## What to expect

| Step | When |
|---|---|
| Acknowledgement | Within 3 business days |
| First assessment and severity | Within 10 business days |
| Fix | Critical within 7 days, high within 30, medium within 90, where we can |
| Disclosure | Coordinated with you; by default 90 days after the report or when the fix ships, whichever is first |

There is no paid bug bounty yet; we credit researchers who want it once the fix ships.

## Supported versions

| Component | Supported |
|---|---|
| Web apps and API | The version deployed on `veryheard.com`, `work.veryheard.com`, `console.veryheard.com`, `api.veryheard.com` |
| Mobile apps | The two latest store releases (D-060) |

## How we work

The security architecture, threat model and controls are in `docs/architecture/security-architecture.md`;
security tests in `docs/delivery/testing/security-testing.md`; incident handling in
`docs/delivery/runbooks/incident-response.md`.
