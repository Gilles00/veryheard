# Features: business rules

Each folder holds the rules for one area, shared by every experience (customer app, work mode, workspace,
console, widget, BPO). Screens are in `docs/experiences/`; exact tables, functions and endpoints are in
`docs/contracts/`.

## How to read these files

- **Rules are requirements.** If code and a rule disagree, the rule wins until a decision changes it.
- **DEFAULT** marks a starting value a company admin (or the console) can change within the stated limits,
  or a proposal pending Gordon's confirmation.
- **Operation names** such as `report_issue`, `send_message` or `submit_claim` are domain commands. Each is one
  SQL command function (`docs/contracts/data/functions.md`) exposed by one `/v1` endpoint
  (`docs/contracts/http/`). Also called RPCs.

## Folders

| Folder | Rules for |
|---|---|
| `identity-and-membership/` | Identities, sign-in, sessions, MFA, memberships, invitations, roles, permission catalogue, scopes |
| `companies-and-claims/` | Business profiles, handles, links and QR codes, verification, unclaimed companies, outreach, claiming |
| `veryheard-ai/` | The customer-facing AI, AI-first features, the company AI agent (`company-agent.md`), setup assist, staff assist, safety rules |
| `conversations/` | Conversations, messages, layers, chat features, attachments |
| `cases/` | Case states and transitions, tasks, what customers see, resolution, merge and split |
| `workflows-and-routing/` | Workflows, stages, versions, milestones, queues, routing, ownership |
| `service-levels/` | SLA clocks, ETA policy, escalation, company defaults |
| `channels/` | Native, widget, WhatsApp, email; inbound and outbound rules |
| `notifications/` | In-app, push, email; preferences; payload privacy |
| `reporting/` | KPI definitions and calculation rules |
| `billing-and-plans/` | Stripe subscriptions, trials, seats, usage, tax, dunning, entitlements |
| `maps-and-location/` | Google Maps usage, places, addresses, location privacy |
| `trust-and-safety/` | Abuse controls, reports, blocks, moderation, rate limits |
| `privacy-and-data-rights/` | Minimum data, consent, rights, retention, deletion, processors |
| `platform-governance/` | Platform roles, support access, audit, feature flags, market settings |
