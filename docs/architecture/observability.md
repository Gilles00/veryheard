# Observability

What we log, measure and alert on, without collecting personal data we do not need.

## 1. Signals

| Signal | Tool | Rules |
|---|---|---|
| Errors | Sentry, US data storage location (D-182), in Django, Next.js, edge functions (their own sender, D-233) and, from M25.1, Flutter | `send_default_pii` off; a `before_send` scrubber drops request bodies, cookies, `Authorization` headers and query strings with `token`, `code` or `email`; session replay on errors only in the web apps, fully masked (D-236); releases tagged with the Git SHA; source maps and Dart symbols uploaded from CI only |
| Logs | One JSON object per line (structlog / `@veryheard/core/observability/log` / Deno `console` JSON) → Vercel's and Supabase's own logs; no Vercel log drain until a log processor is approved | The shared fields of §1a — never bodies, emails, phones, tokens, codes or AI text |
| Traces | OpenTelemetry in Django (HTTP, DB, outbound providers, AI routes) | Sample 10 % **DEFAULT**, 100 % on errors |
| Web traces and logs | Sentry in the three web apps (D-236) | Traces 10 % in production, 100 % in development, spans scrubbed; Sentry Logs gets warning and error console lines only, redacted |
| Metrics | SQL rollups for product metrics (`docs/features/reporting/README.md`); platform metrics from logs | Aggregates only |
| Uptime | One Sentry Uptime monitor (D-233, D-237) on production `GET /v1/health` (DB reachable, queues readable, JWKS fresh); the web hosts and staging wait (`docs/delivery/runbooks/observability.md`) | Every minute, from Sentry's regions in turn; alerts by email to Gordon until Q-041 |
| Audit | `audit.*` tables and `case_events` | Not logs: business records with their own retention |
| Security events | `private.security_events`, Supabase Auth logs, Vercel Firewall logs, rate-limit hits | Per person and per IP prefix; feed §3a |

### 1a. Log fields (every runtime)

Each line is one JSON object, so one query reads the API's, the web apps' and the edge functions' logs alike. The
names follow what the API's structlog pipeline writes.

| Field | Meaning | Django (structlog) | Next.js server (`createLogger`) | Edge functions (`_shared/log.ts`) |
|---|---|---|---|---|
| `timestamp` | ISO 8601, UTC | yes | yes | yes |
| `level` | `debug`, `info`, `warning`/`warn`, `error`, `critical` | yes | `info`, `warn`, `error` | `info`, `warn`, `error` |
| `logger` | Where the line comes from | module name | name given to `createLogger` | the function's name |
| `event` | A fixed snake-case name (`database_unavailable`), never a sentence with values | yes | yes | yes (`internal`, `db_error`, `bad_signature` …) |
| `request_id`, `route`, `method`, `status`, `duration_ms` | The request, when there is one | per request | when the caller passes them | `route` (webhook-ingest) or `action` (auth-send-email) |
| `user_id`, `org_id` | Ids only | per request | when the caller passes them | never |
| `queue`, `job` | Background work | jobs | — | — |
| `code`, `held_back`, `status` | SQLSTATE or provider status; lines held back by the one-a-minute limit | — | — | yes |
| `exception` | Type, first message line and stack, redacted (D-207) | yes | yes | not logged; sent to Sentry only |

**Never written**, in any runtime: request or response bodies, headers, cookies, query strings, emails, phone numbers,
names, message or note text, AI prompts or output, tokens, codes, passwords, keys, IP addresses, connection strings.
Every logger drops fields with these names (`authorization`, `cookie`, `token`, `password`, `secret`, `email`, `phone`,
`body`, `text`, `content`, `prompt`, `code`, `otp`, `query`, `ip` …) and redacts emails, JWTs, bearer tokens, URL
query strings, connection-string credentials and digit runs of six or more in what is left (the edge functions use fixed values only and keep
`code` for an SQLSTATE). Error lines become Sentry events, one per error per minute, where the error is its `event` with its `route`,
`action`, `code` and `status` (D-208, D-209). Vercel log drains
are **not used** until a log processor is approved and listed as a sub-processor.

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
