# Observability

What we log, measure and alert on, without collecting personal data we do not need.

## 1. Signals

| Signal | Tool | Rules |
|---|---|---|
| Errors | Sentry, US data storage location (D-182), in Django, Next.js, edge functions and, from M25.1, Flutter | `send_default_pii` off; a `before_send` scrubber drops request bodies, cookies, `Authorization` headers and query strings with `token`, `code` or `email`; session replay on errors only in the web apps, fully masked (D-236); releases tagged with the Git SHA; source maps and Dart symbols uploaded from CI only |
| Logs | Structured JSON (structlog / Next.js logger / Deno `console` JSON) → Vercel log drain and Supabase logs | Fields: `ts`, `level`, `request_id`, `route`, `status`, `latency_ms`, `user_id`, `org_id`, `queue`, `job`, `event` — never bodies, emails, phones, tokens, codes or AI text |
| Traces | OpenTelemetry in Django (HTTP, DB, outbound providers, AI routes) | Sample 10 % **DEFAULT**, 100 % on errors |
| Web traces and logs | Sentry in the three web apps (D-236) | Traces 10 % in production, 100 % in development, spans scrubbed; Sentry Logs gets warning and error console lines only, redacted |
| Metrics | SQL rollups for product metrics (`docs/features/reporting/README.md`); platform metrics from logs | Aggregates only |
| Uptime | Sentry Uptime monitors (D-233) on every host and `GET /v1/health` (DB reachable, queues readable, JWKS fresh); production hosts only while D-230 keeps the apps off staging | Every minute from 3 regions where the plan allows; alerts by email to Gordon until Q-041 |
| Audit | `audit.*` tables and `case_events` | Not logs: business records with their own retention |
| Security events | `private.security_events`, Supabase Auth logs, Vercel Firewall logs, rate-limit hits | Per person and per IP prefix; feed §3a |

Log retention and access: application logs 30 days, Auth logs 90 days (privacy inventory); readable by Gordon and,
later, platform staff with `security_privacy`; log drains go only to the approved processors.

## 2. Service level objectives (first release)

| SLO | Target | Measured by |
|---|---|---|
| API availability (non-5xx) | 99.9 % monthly | Vercel logs + uptime checks |
| API latency (reads / writes) | p95 < 300 ms / < 600 ms at the API | Traces |
| Message delivery (native, online) | p95 < 1.5 s end to end | Synthetic chat check every 5 minutes |
| Queue age | < 60 s p95 for `notify`, `inbox`; < 5 min for others | Job logs |
| AI turn first token | < 4 s p95 | `ai_runs` |
| Escalation job lag | < 2 minutes | `cron.job_run_details` |

## 3. Alerts (to Gordon's phone, Q-041)

While Gordon is the only person on call, every Sev 1 alert also goes by email to the security address, and a second
person (DEFAULT: none yet) is added here when one joins; until then a missed alert is caught by the daily digest.

API 5xx rate > 2 % for 5 minutes; uptime check failing twice; queue age above target for 10 minutes; any dead
letter in 15 minutes; escalation job failed; AI failover rate > 20 % for a capability; AI daily spend > 80 %
of cap; Stripe webhook failures; Supabase advisor new security warning; certificate or domain expiry in
< 21 days; backup job failed.

## 3a. Security signals (D-167)

| Signal | Alert when (DEFAULT) | First step |
|---|---|---|
| Failed sign-ins | > 20 per account or > 200 per IP prefix in 10 minutes | Turnstile tightened, check for credential stuffing |
| Two-step failures | > 10 per account in 15 minutes | Account paused for 15 minutes (built in); review the account |
| Backup code used, two-step reset by an admin, recovery request opened | Every time (email to the person; daily digest to Gordon) | Check it matches a real request |
| Break-glass grant created; new `root` or `security_privacy`; new owner or admin in any organisation | Every time, at once | Confirm it was intended |
| 403 or 404 on ids from one user | > 50 in 5 minutes | Possible id guessing (IDOR probe): block the token, read the routes |
| 429 rate-limit responses | > 5 % of requests on a route for 10 minutes | Abuse or a client bug |
| Audit chain check fails or differs from the R2 anchor | Every time | Sev 1 |
| An Auth intent is `stuck` (Auth and database disagree, D-185) | Every time | Sev 2: compare Auth with the intent, finish or fail it by hand, record the cause |
| Supabase advisor new security warning; gitleaks or CodeQL alert on `develop` | Every time | `sec:` PR the same day |
| Answer-check failures (AI) | > 5 % of autonomous sends in an hour | Consider the company or route kill switch |
| AI agent auto-paused; prompt-injection pattern flagged by message analysis | Every time (company admins; daily digest to Gordon) | Review the answers involved |
| Signed URL or export volume per user | > 10× that user's usual day | Possible scraping or exfiltration |

## 4. Dashboards

Console S07 (usage, integrations, dead letters, AI by route), S09 (incidents and operations). Vercel and
Supabase dashboards for raw infrastructure.

## 5. Runbooks

`docs/delivery/runbooks/incident-response.md` lists the first steps for each alert.
