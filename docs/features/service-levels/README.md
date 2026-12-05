# Service levels: SLA clocks, ETA and escalation

Rules from D-017, D-018 and D-019. Timers and escalations run in Postgres
(`pg_cron`, `docs/architecture/events-and-jobs.md` §4); every function takes an injectable `p_now`.

## SLA clocks (D-017)

Each case gets an **SLA policy** chosen by the first matching rule (case type, severity, channel, branch, plan)
with three targets in working minutes and a business calendar.

| Clock | Starts | Stops | Notes |
|---|---|---|---|
| First response | `received_at` = channel timestamp of the earliest linked customer message, or creation for customer-created cases | First qualifying public reply after `received_at` (human, or AI-drafted and sent by an agent; an AI answer sent in *Answer, then review* counts only when an agent approves it, at the approval time, D-147) | Ingestion time is stored separately |
| Next update | After each public reply or update while the case is open | Next public reply or update | Not running in `waiting_customer` or `resolved` |
| Resolution | `received_at` | `resolved` | Reopening starts a new instance; the old one keeps its result |

- Counted in the calendar's working minutes and timezone (D-025), using
  `private.working_minutes_between`. Holidays from the calendar's holiday list.
- **Pause**: only during `waiting_customer`, only if `pause_when_waiting_customer` is true on the policy (DEFAULT
  true), and only the resolution clock.
- **At risk** when remaining working minutes ≤ the policy's threshold (DEFAULT 25% of the target).
- **Breached** when the due time passes unmet; `breached_at` set once, never cleared.
- Changing the case type or severity recalculates targets from that moment and logs the change; time already
  spent is kept.

## ETA policy (D-018)

The customer sees an ETA only when one of these is true:

1. The SLA policy marks the resolution target as a **customer promise** → ETA = resolution due time (moves with
   allowed pauses). Copy: "Expected by Fri 22 Nov · based on Fernway's 48-hour service target".
2. The owner **sets an ETA** with a reason → copy: "Expected by Fri 22 Nov · estimated by the Support team".

Every ETA change records old and new values, reason, actor, time and whether the customer was notified; the
customer is notified by DEFAULT. No statistical ETA until there is enough calibrated history (Phase 4).

## Escalation (D-019)

The escalation matrix: levels, a working-time clock, targets per level, and a history that is never reset.

**Triggers**

| Trigger | Fires when | Typical target |
|---|---|---|
| `unattended` | A conversation is unanswered and unassigned, or a case has no owner, for N working minutes | Queue lead → supervisor |
| `first_response_at_risk` / `_breached` | First-response clock at risk / breached | Owner → supervisor |
| `update_overdue` | Next-update clock breached | Owner → supervisor |
| `resolution_at_risk` / `_breached` | Resolution clock at risk / breached | Owner + task owners → operations manager |
| `resolution_disputed` | Customer says a resolved case is not resolved | Supervisor → service manager |
| `security_flag` | Staff flag fraud or security on a case | Security triage role → security/privacy officer |

**Rules**: per company, per trigger, levels L1…Ln, each with an offset (working minutes after the trigger
condition), a target (role, team or person), actions (`notify`, `add_watcher`, `require_ack`) and optionally
`auto_assign_to_target` (DEFAULT off).

**Engine**: `pg_cron` every minute runs `private.run_escalations(p_now)`. It is idempotent: a level fires once per
case, rule and timer instance (unique key). Each firing inserts `case_escalations`, a `case_events` row
(`escalated`, actor "System") and a `domain_events` row; notifications go through the queue, at most one per
recipient per case per level. Escalations resolve when their condition clears (timer met, owner set, case
resolved) but stay in history. Supervisors acknowledge with `acknowledge_escalation`.

## Customer nudges and reminders (D-088)

When a company passes a reply target it shows to customers (an SLA target marked customer-visible) or, without
one, after 3 business days with no public update **DEFAULT**, the customer sees it on the case and as a live
card. *Send a reminder* (`send_case_reminder`) adds a public case event and notifies the owner and their
supervisor. Limits **DEFAULT**: one reminder per case per 24 hours, three per case; not for `pending_company`
cases. Reminders never pause, reset or change SLA clocks or escalation.

## Defaults a company can change

| Setting | DEFAULT | Limits |
|---|---|---|
| Auto-close after `resolved` | 7 days | 1–30 days |
| Customer reopen window | 14 days | 0–90 days |
| Customer message edit window | 15 minutes | 0–60 minutes |
| Pause resolution while waiting for customer | On | — |
| At-risk threshold | 25% of target | 5–75% |
| Show owner's first name to customers | On (else team name) | — |
| Notify customer on ETA change | On | — |
| Starter SLA policy | First response 2 h, next update 24 h, resolution 72 h, Mon–Fri 08:00–17:00 | Company sets its own; not a customer promise until marked |
