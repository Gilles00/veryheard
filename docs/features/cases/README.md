# Cases

A **case** is a structured request to resolve something: one owner, a fixed system state, a company
workflow stage, SLA timers and a public timeline (D-015, D-016).
Items marked **DEFAULT** can be changed by a company admin within the limits in
`docs/features/service-levels/README.md` §Defaults.

## Case states (D-015)

Fixed system states. Companies cannot add states; they add stages (§3).

| State | Customer label (exact copy) | Progress step | Timers |
|---|---|---|---|
| `pending_company` | Waiting for company | `JoinTracker` instead of the bar | No clocks. The company is not on Veryheard yet (D-069); nothing is visible to it until it claims its profile (D-100) |
| `new` | Received | 1 Received | First response and resolution start at `received_at` |
| `triage` | Received | 1 Received | Being classified; owner and severity decided |
| `assigned` | Assigned | 2 Assigned | Named owner accountable |
| `in_progress` | In progress | 3 In progress | Work and approvals under way |
| `waiting_customer` | Action needed from you | 3 (highlighted) | Pauses resolution only if the policy allows; reminders sent |
| `waiting_partner` | In progress | 3 | Never pauses; delay must stay visible internally |
| `resolved` | Resolved — please confirm | 4 Resolved | Resolution timer stops; confirmation window starts |
| `closed` | Closed | 5 Closed | All timers stopped; audit kept |
| `reopened` | Reopened | back to 2 | New resolution timer instance; reopen counted |

Progress bar for customers: **Received → Assigned → In progress → Resolved → Closed**, with "Action needed from
you" shown as an interruption on step 3 and "Reopened" restarting at step 2.

### Transitions

| From | To | Who | RPC |
|---|---|---|---|
| (none) | `pending_company` | customer through Veryheard AI, company unclaimed | `submit_intake` |
| `pending_company` | `new` | automatic when the claim completes; `received_at` = claim time (D-100) | `submit_claim` |
| `pending_company` | `closed` | customer withdraws; or automatic after 60 days, reason `company_not_joined` **DEFAULT** | `withdraw_case` / job |
| (none) | `new` | customer (`report_issue`, or `submit_intake` for a company on Veryheard), agent (`create_case`), channel processor | — |
| `new` | `triage` | routing or agent with `cases.update` | `change_case_state` |
| `new`, `triage`, `reopened` | `assigned` | setting an owner moves here automatically | `assign_case` |
| `assigned`, `reopened` | `in_progress` | owner / `cases.update`; also any stage mapped to `in_progress` | `move_case_stage` / `change_case_state` |
| `assigned`, `in_progress`, `waiting_partner` | `waiting_customer` | owner, by requesting information | `request_customer_info` |
| `waiting_customer` | `in_progress` | automatic when the customer answers (`submit_case_info` or a message linked to the case) **DEFAULT on** | — |
| `assigned`, `in_progress` | `waiting_partner` | owner | `change_case_state` |
| `waiting_partner` | `in_progress` | owner | `change_case_state` |
| `assigned`, `in_progress`, `waiting_*` | `resolved` | `cases.resolve`, with resolution code | `resolve_case` |
| `resolved` | `closed` | customer confirms; or automatic after 7 days without an answer **DEFAULT** | `respond_to_resolution` / job |
| `resolved` | `reopened` | customer says it is not resolved (reason required) | `respond_to_resolution` |
| `closed` | `reopened` | customer within 14 days of closing **DEFAULT**; staff with `cases.update` any time | `reopen_case` |
| any open state | `closed` | `cases.close_unresolved` with reason `duplicate`, `spam`, `withdrawn`, `merged`, `no_response` | `close_case` |
| any open state | `closed` | customer withdraws their case | `withdraw_case` |

Every transition writes a `case_events` row (append-only) and a `domain_events` row. Invalid transitions raise
`INVALID_STATE`. Nothing deletes a case (D-057).

## Tasks and contributors

- Tasks are the work of other people on a case: "Approve refund" (Finance), "Visit site" (Technician). Each has a
  title, assignee (membership or team), due time, status `open` / `done` / `cancelled`, optional approval outcome.
- Collaborators see a case only through their tasks (docs/features/identity-and-membership/README.md) and work in My tasks (A16).
- A stage can require its tasks to be done before the case leaves it.
- Task assignees are **contributors**; they never become accountable for the case.
- Task details for field staff (instructions, checklist, *I can't do it* with a reason): Q-031 **DEFAULT**.

## What the customer sees on a case

- Header: case number, title, company, customer label of the state (or the stage's standard milestone, D-104).
- Progress bar (§2), owner shown as "Grace · Support team" or the team name only (company setting); no internal
  personnel details.
- Time: first-reply target if the company promises one, last meaningful update, ETA only per §9.
- Activity: automatic milestone entries (received, assigned, info requested, resolved, closed, reopened) and the
  **public updates** agents publish (`publish_case_update`), with customer replies and reactions. Internal
  transitions that do not change the customer label are not shown.
- While `pending_company`: "Waiting for company", the join steps (case written, link sent, they join, they reply),
  each notice in the activity, *Other ways to reach them* and *Withdraw case* (`docs/features/veryheard-ai/README.md` §2.2).
- Actions: answer an information request (form fields and documents), send a message about the case, confirm or
  dispute a resolution, reopen within the window, rate the service, withdraw an open case.
- A one-line "Summary by Veryheard AI" and *Ask about this case*, built from the public timeline only
  (D-085, `docs/features/veryheard-ai/README.md`).
- Nudges and *Send a reminder* when a customer-visible target has passed (D-088).

## Resolution, confirmation, reopening and feedback

- `resolve_case` needs a resolution code, optional root-cause code, an optional public resolution message and
  optional evidence. "Agent clicked resolved" ≠ "customer's problem solved": both are tracked
  (`resolved_at`, `customer_confirmed_at`).
- The customer is asked "Was your issue resolved?" Yes → `closed` (confirmed). No → reason → `reopened` and the
  `resolution_disputed` trigger. No answer → `closed` after the auto-close period, marked unconfirmed.
- Reopen window after `closed`: DEFAULT 14 days for customers. After it, the customer starts a new case and the
  app links it to the old one (`related_case_id`).
- Feedback: after closing (or with a confirmation) the customer may rate 1–5 with a comment, once per resolution
  cycle (`rate_case`).

## Merge, split and duplicates

- **Merge** (`merge_cases`): the source case is closed with reason `merged` and points to the target; its linked
  messages, tasks and attachments become visible from the target; the customer sees "Merged into FWM-1042".
  Both cases must belong to the same company and customer.
- **Split** (`split_case`): selected messages move to a new case with the same customer; history is logged on both.
- Duplicate detection (Phase 2, AI) only suggests; staff decide.

## Case numbers

Shown as `<PREFIX>-<n>` (for example `FWM-1042`); the prefix is the company's (A15 General & legal), the number
comes from `private.next_case_no(org_id)` (gap-tolerant, never reused). Never shown without the prefix.

## Related

States in the contract: `docs/contracts/data/cases-and-workflows.md`; endpoints:
`docs/contracts/http/paths/cases.yaml`; events: `docs/contracts/events/README.md`.
