# Domain events

Written by commands in the same transaction (outbox, D-021, D-116). Consumers: `docs/architecture/events-and-jobs.md`.

## Envelope (`app.domain_events`)

```json
{
  "id": "uuid",
  "type": "case.state_changed",
  "version": 1,
  "org_id": "uuid | null",
  "aggregate": "case",
  "aggregate_id": "uuid",
  "actor": { "kind": "member | customer | system | platform | bot", "id": "uuid | null" },
  "layer": "l0_public | l1_internal | l2_restricted | l4_system",
  "payload": { "...": "ids and small fields only; no message bodies, emails or phones" },
  "created_at": "timestamp"
}
```

- `type` and `version` together define the payload shape. A payload change that is not additive bumps `version`
  and consumers handle both versions until the old one is gone.
- Events are append-only and never deleted by app code (retention job only).
- Outgoing company webhooks (Phase 2, M18) publish a documented subset with the same envelope, signed
  (HMAC-SHA256, timestamped).

## Event types

Written by RPCs in the same transaction (D-021). Each has `type`, `version`, `org_id`, `aggregate_id`, payload.
`conversation.started`, `message.received`, `message.sent`, `message.delivery_updated`, `note.added`,
`case.created`, `case.assigned`, `case.state_changed`, `case.stage_changed`, `case.update_published`,
`case.info_requested`, `case.eta_changed`, `case.resolved`, `case.resolution_confirmed`,
`case.resolution_disputed`, `case.reopened`, `case.closed`, `case.merged`, `task.assigned`, `task.completed`,
`sla.at_risk`, `sla.breached`, `escalation.triggered`, `membership.invited`, `membership.changed`,
`access.granted`, `access.revoked`, `verification.decided`, `org.status_changed`, `privacy.request_created`,
`intake.submitted`, `org.unclaimed_created`, `claim.outreach_requested`, `outreach.call_completed`, `claim.notice_sent`, `claim.started`,
`claim.submitted`, `claim.decided` (M8–M9, `docs/features/veryheard-ai/README.md`).

## More event types

`message.edited`, `message.removed`, `attachment.uploaded`, `attachment.scanned`, `ai.turn_completed`,
`ai.draft_updated`, `reminder.sent`, `subscription.changed`, `seat.changed`, `usage.recorded`,
`outreach.attempt_scheduled`, `outreach.attempt_completed`, `privacy.export_ready`, `privacy.deletion_completed`,
`flag.changed`, `market.settings_changed`, `ai.reply_drafted`, `ai.reply_sent`, `ai.reply_reviewed`,
`ai.handoff_created`, `ai.review_overdue`, `kb.source_added`, `kb.version_published` (D-146–D-148),
`ai.org_key_changed`, `ai.org_key_failed`, `ai.credits_threshold` (80 % and 100 %), `ai.org_keys_switched`
(the company's AI starts or stops running on its own keys) (D-179). No payload ever carries a key.

## M1 payloads (version 1)

| Type | Aggregate | Payload (ids and small fields only) |
|---|---|---|
| `org.created` | organisation | `origin` (`self_signup`, `invited`), `market_code`, `country_code` |
| `membership.invited` | invitation | `invitation_id`, `role_key`, `resend` (no email address) |
| `membership.changed` | membership | `membership_id`, `user_id`, `change` (`joined`, `role_changed`, `suspended`, `reactivated`, `removed`, `invitation_revoked`), `role_key?`, `previous_role_key?` |
| `security.notice` | profile | `user_id`, `kind` (a `security_event_kind`), `notify_org_admins` (bool), `org_ids[]`, `recovery_request_id?`, `security_event_id?` |
| `security.recovery_completed` | profile | `user_id`, `recovery_request_id` (written by `private.complete_eligible_recoveries`; the `security` consumer deletes the factors by admin call through an Auth intent, D-181, D-185) |
| `flag.changed` | flag | `flag_key`, `default_on` |

`security.notice` carries no code, token or email: the `notify` consumer looks the address up, creates one
`security_notice_tokens` row per recipient for *This wasn't me*, and sends the notice. Layer: `l4_system` for
`security.*`, `l1_internal` for `membership.*` and `org.created`.

## Routing to queues (`private.event_routes`, seeded by migrations)

| Queue | Event types |
|---|---|
| `notify` | `message.received`, `message.sent`, `note.added` (mentions), `case.*` milestones, `task.assigned`, `escalation.triggered`, `claim.decided`, `org.unclaimed_created` (customer), `reminder.sent`, `privacy.export_ready`, `security.notice` (email only, never push) |
| `security` | `security.recovery_completed` (M1.9) |
| `outbound` | `message.sent` on external channels |
| `ai` | `case.update_published`, `case.state_changed` (companion summary refresh), `intake.submitted`, `message.received` (company agent, only for organisations and channels where it is on), `kb.source_added` |
| `embed` | `message.received`, `message.sent`, `note.added`, `case.created`, `case.update_published`, profile changes |
| `scan` | `attachment.uploaded` |
| `outreach` | `claim.outreach_requested`, `outreach.attempt_scheduled` |
| `billing` | `seat.changed`, `usage.recorded`, `subscription.changed` |
| `exports`, `deletions` | `privacy.request_created` |
