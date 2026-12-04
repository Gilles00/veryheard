# Reporting: KPI definitions

One definition per metric, used by the company dashboard (A01, A12), BPO dashboards (B01, B06, B09), the
console (S01, S08) and any public figure (C23). Dashboards show the definition, filters, denominator, period
and data freshness next to every number. Sandbox cases (`is_sandbox`) are always excluded.

## Rules

- Times are **working time** in the SLA policy's calendar unless the metric says "elapsed".
- Medians, not averages, for durations. Show the sample size; below 20 cases show "Not enough data" instead of
  a number.
- A period is assigned by the event that completes the metric (e.g. resolution metrics by `resolved_at`).
- Rates show numerator / denominator on hover.
- Never rank people on raw counts; workload metrics are adjusted for complexity and hours.

## Service metrics

| Metric | Definition | Notes |
|---|---|---|
| First-response time | Working time from `received_at` to the first qualifying public reply (docs/features/service-levels/README.md) | Median; per case |
| Conversation reply time | Working time from a customer message that made a conversation unanswered to the next public reply | Inbox health, includes chats without cases |
| Resolution time | Working time from `received_at` to `resolved_at` of the first resolution, minus allowed pauses | Reopened cases also reported separately |
| SLA attainment | Timers met / timers due in the period, per clock | Excludes cancelled timers |
| Breaches | Timers with `breached_at` in the period | With breach reasons |
| Backlog age | Open cases by elapsed age bands (< 1 day, 1–3, 3–7, 7–30, > 30) and severity | Elapsed time |
| Unassigned | Open cases with no owner, and unanswered unassigned conversations | Snapshot |
| Customer-confirmed resolution | Cases closed with `confirmed` / cases where confirmation was requested | Show response rate; response bias warning |
| Reopen rate | Resolved or closed cases reopened within the reopen window / cases resolved in the period | Premature-closure signal |
| First-contact resolution | Cases resolved with no reassignment and no customer info request / cases resolved | |
| CSAT | Ratings 4–5 / valid ratings | Show response rate |
| Escalations | Escalations fired per 100 cases, by trigger and level | |
| Agent workload (adjusted) | Resolved cases weighted by case type complexity / agent working hours | Complexity weights set per case type |
| Root causes | Share of resolved cases by root-cause code | Top 10 with "uncoded" shown |

## Network and business metrics (console)

| Metric | Definition |
|---|---|
| Active customers (WAU / MAU) | Distinct customers who sent a message or opened a case in 7 / 30 days |
| Cross-company usage | Active customers with ≥ 2 distinct companies in 30 days / active customers (network effect) |
| Activated company | A company that received ≥ 20 conversations and resolved ≥ 5 cases within 30 days of going live |
| Paid tenant retention | Paying companies at the start of a cohort still paying after N months |
| MRR / NRR | Recognised monthly recurring subscription revenue / cohort revenue change including expansion and churn |
| Gross margin | Revenue minus infrastructure, messaging, AI, payment fees and support costs, per plan |

## Veryheard AI and claims (M8–M9)

| Metric | Definition |
|---|---|
| Intake completion | Intakes submitted / intakes started (a started intake = the customer sent at least one message in a new intake) |
| Handover rate | Submitted intakes for companies already on Veryheard / submitted intakes |
| AI correction rate | Submitted intakes where the customer edited the draft or rejected a company match / submitted intakes |
| Claim rate (30 days) | Unclaimed companies claimed within 30 days of their first case / unclaimed companies created in the cohort |
| Time to claim | Median time from an unclaimed company's first case to the claim |
| Cases delivered by claim | Cases that moved `pending_company` → `new` in the period |
| Notice reach | Notices delivered / notices sent, by channel; opt-out rate = opt-outs / delivered notices |
| AI cost per submitted intake | Model cost (from `ai_runs`) / submitted intakes |
| Online lookup hit rate | Intakes for companies not on Veryheard where a published number was found / those intakes |
| Number confirmation rate | Numbers marked `verified_by_call` / numbers called |
| Call reach | Calls answered by a person / calls placed; cost per confirmed number |
| Cases from listed unclaimed profiles | Cases started with *Report a problem to them* on an unclaimed profile found in search / cases for unclaimed companies |
| Provider failover rate | AI, search or voice requests served by a fallback provider / all requests, per capability |
| Share of cases started from Home | Cases created through `submit_intake` / all customer-created cases |
| Photo-read acceptance | Photo reads whose fields the customer kept unedited / photo reads |
| Voice use | AI turns that started with speech input / AI turns |
| Sign-ups at Send case | New accounts created from the sign-in sheet at *Send case* / anonymous drafts that reached *Send case* |
| Companion questions per case | *Ask about this case* questions / cases with the companion shown |
| Reminder effect | Cases with a public company reply within 24 h after a reminder / reminders sent |
| Claim rate without calls | Claims within 30 days for unclaimed companies reached by email or shared link only (D-127) / those companies |

## Company AI agent (M11, D-146–D-149)

Per company, channel and period: AI answers sent; drafts sent unchanged, edited and discarded; approvals,
corrections and flags after send; hand-offs by reason; time to first answer by AI and by people (separately,
never blended); review lag against the review target; knowledge gaps (hand-offs "not in knowledge" by topic);
customers asking for a person after an AI answer; AI credits used; calls and estimated cost on the company's own
provider keys, days on them and key failures (D-179, never counted as credits). Shown on A01 and A45; console S13 shows the
same across companies without content.

**Per AI agent (D-153)**, the same counts split by agent and version, plus: conversations answered first; passes
between agents; answered without a hand-off and approved on review; answer-check failures; auto-pauses; tests
passed per published version. Shown on A48 *Performance* and A46 (last 7 days).

**Quality (QA reviewer, D-160)**: share of sampled conversations meeting each checklist criterion, by queue,
channel, case type and AI agent (AI-answered and person-answered conversations shown separately), confirmed and
disputed findings, sample size. Never by staff member. Case assistant: suggestions applied / dismissed by kind.
Knowledge curator: drafts published / discarded, gaps closed.

## Public company metric (Phase 2, Q-015)

"Replies in about X" (wording fixed by D-067): median conversation reply time over the last 30 days, rounded up to a friendly unit
(15 min, 30 min, 1 h, 2 h, 4 h, 1 day), shown only with ≥ 20 qualifying conversations; the company can hide it.

## How metrics are computed

- Rollup tables refreshed by `private.refresh_rollups(p_now)` every 15 minutes and nightly; dashboards read
  rollups through views scoped by RLS; no raw identifiers leave the database (privacy rules).
- Every metric has a SQL definition in the migration that creates it and a pgTAP test with a fixed data set.
- Product analytics on clients: none at launch (Q-038); usage questions are answered from server-side events.
