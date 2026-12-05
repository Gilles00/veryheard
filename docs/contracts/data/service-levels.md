# Data: SLA and escalation (M5)

Rules: `docs/features/service-levels/README.md`. Jobs: `docs/architecture/events-and-jobs.md` §4.

- `business_calendars` (tenant): `name`, `timezone`; `calendar_windows (calendar_id, weekday, starts, ends)`
  (windows may cross midnight); `calendar_holidays (calendar_id, date, name)`.
- `sla_policies` (tenant): `name`, `priority`, `match jsonb` (case types, severities, channels, branches),
  `calendar_id`, `first_response_min`, `next_update_min`, `resolution_min`, `at_risk_pct`,
  `pause_when_waiting_customer`, `resolution_is_customer_promise`, `is_active`.
- `sla_timers` (tenant): `case_id`, `clock`, `instance` (increments on reopen), `target_min`, `started_at`,
  `due_at`, `paused_at?`, `paused_min`, `stopped_at?`, `at_risk_at?`, `breached_at?`, `status`.
- `escalation_rules` (tenant): `trigger`, `level`, `offset_min`, `target_role_id?`, `target_team_id?`,
  `target_membership_id?`, `actions text[]`, `auto_assign_to_target`, `is_active`; unique `(org_id, trigger, level)`.
- `case_escalations` (tenant): `case_id?`, `conversation_id?`, `rule_id`, `level`, `timer_instance`, `fired_at`,
  `acknowledged_by?`, `acknowledged_at?`, `resolved_at?`; unique `(rule_id, case_id, conversation_id, timer_instance)`.
- `sla_policies.customer_visible_targets text[]` (which clocks customers may see, feeds D-088 nudges).
