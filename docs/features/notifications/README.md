# Notifications

In-app for everything; push for messages, case milestones, assignments and escalations; email for sign-in
codes, staff invitations and digests, security notices and opted-in customer emails. **No SMS to customers**
(D-095); SMS only to reach businesses where a market allows it (D-127).

## Channels

| Channel | Customers | Staff | Notes |
|---|---|---|---|
| In-app (`app.notifications`, realtime `user:<id>`) | Yes | Yes | Source of truth for the bell and badges |
| Push: FCM (Android, iOS via APNs), Web Push (PWA) | Yes | Yes (work mode) | On iPhone, web push needs the PWA on the Home Screen |
| Email | Sign-in codes; optional case milestones | Invitations, mentions digest, escalations, security | Brevo (D-183) |

## Rules

- The `notify` consumer checks preferences per category and channel, per-company mutes, quiet hours
  (customer-set; staff on-call overrides only for escalations **DEFAULT**) before sending.
- **Payload privacy**: push payloads carry `{ type, target, org_id }` and a short neutral title and body;
  sensitive companies and every work-mode push carry no message or note text ("New chat assigned to you").
  Clients load content after opening, through the API.
- At most one push per recipient per case per escalation level; message pushes are collapsed per
  conversation (one visible notification, updated count).
- Ask for push permission only after the first sent message, through the primer (C05).
- Device tokens are removed on sign-out and when a provider reports them invalid.
- Deep link targets: `docs/contracts/http/README.md` → Deep links. Unknown or forbidden targets open Inbox
  with "That page isn't available."

## Categories

| Category | Default (customer) | Default (staff) |
|---|---|---|
| `messages` | Push on | Push on (assigned and mentions) |
| `case_updates` (milestones, updates, info requests, resolution prompt) | Push on, email off | — |
| `nudges` (D-088) | In-app only | — |
| `work` (assignments, mentions, tasks due, escalations) | — | Push on |
| `account_security` | Email on (cannot be turned off) | Email on (cannot be turned off) |
| `company_joined` (claims) | Push on | — |
| `digests` | — | Email daily for supervisors **DEFAULT** |

## Notification content

Copy for each notification lives with the screens (FIGMA_BRIEF §12 in
`docs/design/figma-index/figma-brief.md`) and in the message catalogues (D-031).
