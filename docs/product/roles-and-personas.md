# Roles and personas

Who uses Veryheard, what they need, and which role they hold. Permissions per role:
`docs/features/identity-and-membership/README.md`.

## 5. Personas

| Persona | Job to be done | Value / adoption barrier |
|---|---|---|
| Consumer | Find the right company, describe an issue, know what happens next | Free, familiar, easy; network cold start |
| Support agent | Answer customers and move owned cases forward quickly | Clear queue, context, handoffs; no admin burden |
| Supervisor / team lead | Control quality, queue risk and escalations | Actionable real-time view, not another report |
| Company admin / owner | Configure processes, staff, channels | Better resolution, credible ROI, simple onboarding |
| Internal collaborator | Finish assigned operational tasks (technician, store, finance) | Light role without a paid agent seat; works from the Veryheard app (D-102) |
| BPO manager | Serve many clients with isolated data and measurable SLAs | Clear delegation, staffing, billing, QA |
| Platform operator | Keep the network secure, compliant and sustainable | Trust, fraud controls, monitoring, narrow powers |

## Roles at a glance

| Person | Identity | Role / access | Main surface |
|---|---|---|---|
| Customer | Customer account (Apple, Google or email code) | Own conversations and cases | Customer app (web; Flutter from Phase 2, D-176) |
| Guest | Anonymous session (widget, try-before-sign-in, D-087) | One widget conversation or one AI draft | Widget, Home |
| Owner | Staff membership | Everything; MFA required | Workspace |
| Admin | Staff membership | Everything except ownership transfer and closing the organisation; MFA | Workspace |
| Supervisor | Staff membership | All conversations and cases in scope, escalations, analytics | Workspace, work mode |
| Agent | Staff membership (full seat) | Reply, own cases, tasks | Workspace, work mode |
| Collaborator | Staff membership (collaborator seat) | Only tasks and the cases they hold tasks on | Work mode (Tasks), A16 |
| Finance | Staff membership | Billing, analytics, exports; MFA | Workspace |
| BPO roles (Phase 3) | Provider membership + grants | Delegated queues only | Workspace (client context) |
| Platform staff | `platform_staff` + MFA | Platform roles; content only by support access | Console |

## 6. Journeys to design, build and validate

| ID | Journey | Release |
|---|---|---|
| J1 | A supermarket customer scans the store's QR code, chats, reports a missing product, gets a case number and follows the replacement to the end | Phase 1 |
| J2 | A solar customer reports an inverter fault; support routes it to a technician; the case shows the booked visit, evidence and a final confirmation | Phase 1 (visit as a public update; structured appointments later) |
| J3 | A logistics customer reports a delivery problem; dispatch and the driver work on tasks; the customer sees only public updates | Phase 1 |
| J4 | A returning customer searches the directory, pins a verified company and starts a chat | Phase 2 |
| J5 | A BPO agent answers for a retailer and hands an unresolved matter to the retailer's finance team, with attribution and audit | Phase 3 |
| J6 | A retailer, carrier and manufacturer cooperate on one warranty case with explicit data-sharing permissions | Beyond year 1 |
| J7 | A customer with no code tells Veryheard AI that a hardware shop sold them a leaking tank; the shop is not on Veryheard, so the AI finds its number online, calls to confirm it and invite the owner, texts the case link; the shop claims its profile with a code sent to that number and replies (`docs/features/veryheard-ai/README.md`) | Phase 1 pilot (M8–M9, D-073) |
