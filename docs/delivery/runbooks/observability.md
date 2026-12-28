# Observability and renewals

Signals, log fields and alert thresholds are in `docs/architecture/observability.md`; first steps per alert are in
`incident-response.md`. This runbook holds the settings Gordon applies in dashboards and the dates that need renewing.

## Uptime monitors (D-233, D-237)

Sentry Uptime in the `loomatic-systems` organisation (D-235). Every plan includes **one** uptime monitor; each further
one costs $1 a month from a pay-as-you-go budget, so only the API's health check is monitored (D-237). Gordon creates
it on Sentry's Uptime Monitors page, then writes the date under *Applied* below.

| Setting | Value |
|---|---|
| Name | `api production health` |
| Project | `veryheard-api` |
| Environment | `production` |
| URL and method | `GET https://api.veryheard.com/v1/health` (no headers, no body; the endpoint takes no token) |
| Interval | 1 minute |
| Timeout | 10 seconds (health answers in well under a second; a cold start stays inside it) |
| Failure tolerance | 2 consecutive failures (observability.md §3: "uptime check failing twice") |
| Recovery tolerance | 1 success (Sentry's default) |
| Regions | Sentry runs checks from its own regions in turn; the region is not chosen per monitor |
| Allow Sampling | Off (Sentry's default): the check's `sentry-trace` header asks for no trace |
| Alert | An email to Gordon alone when the monitor's issue opens and when it resolves, until Q-041 (M14.4) |
| Owner | Gordon |

What a check counts as a failure: a status outside 200–299 after up to 9 redirects (health answers 503 with the failing
components named), a timeout, a DNS or TLS error. Health's limiter (`public_ip`: 60 a minute per IP) leaves room for
one check a minute. Sentry sends `User-Agent: SentryUptimeBot/1.0` and a `sentry-trace` header that, with *Allow
Sampling* off, starts no trace in the API. Sentry may also add a monitor by itself for the host seen most in error
events: if it does, delete it so the one included monitor stays on health.

### Waiting

| Monitor | URL | Starts when |
|---|---|---|
| Customer web | `GET https://veryheard.com/` | Q-041 (M14.4) or a Sentry plan with more monitors (D-237) |
| Workspace web | `GET https://work.veryheard.com/` | As above |
| Staging API health | `GET https://api.staging.veryheard.com/v1/health` | As above, and once D-230 changes so staging runs the apps |
| Staging web hosts | `https://staging.veryheard.com/`, `https://work.staging.veryheard.com/` | Once D-230 changes |

The console (`console.veryheard.com`) gets no monitor: Cloudflare Access (D-120) answers before the app does.

### Applied

| Date | Monitor | By | Result |
|---|---|---|---|
| — | `api production health` | Gordon | Waiting: `api.veryheard.com` has no DNS record yet (2026-12-29); create the monitor once step 4's records are in |

## Renewals

| What | Where | When | How |
|---|---|---|---|
| `/.well-known/security.txt` (RFC 9116) | `packages/core/src/security/security-txt.ts` (customer and workspace apps) and `apps/api/veryheard/core/security_txt.py` (API) | By **2027-11-01** (30 days before `Expires`): a calendar reminder for Gordon on that date; `scripts/security-txt.test.mjs` warns from then on and fails only once the file has expired | Set `Expires` to a date at most a year ahead in both files (the test checks they agree), in a `chore:` PR |
