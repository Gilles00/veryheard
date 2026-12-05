# Company workspace (web)

The SaaS product companies pay for (`apps/workspace`, `work.veryheard.com`). Every screen is drawn in Figma on page 20 (D-103),
except A10 BPO partners, which is on page 26 with the BPO workspace (Phase 3); PRs show screenshots beside the node IDs. Staff also work from the Veryheard app
(`docs/experiences/staff-work-mode/README.md`).

| File | Screens |
|---|---|
| `sign-in-and-security.md` | A50–A58 sign-in, *Forgot password?*, two-step check and setup, *Your account → Security*, workspace choice, invitations; S00 console sign-in (none drawn yet, D-161) |
| `onboarding-claim-and-ask-ai.md` | A00 setup, A20–A22 claim a business, A40–A43 Ask Veryheard AI |
| `inbox-and-cases.md` | A02 Inbox, A03 Cases and case detail, A45 AI review, A49 Why did the AI say this? |
| `configuration.md` | A04 Queues, A05 Workflows, A06 SLAs, A07 Customers, A08 Knowledge, A09 Team, A10 BPO partners, A11 Channels, A13 Public profile, A15 Settings, A44 AI policy, A59 AI providers, A46 AI agents, A47 New AI agent, A48 AI agent |
| `dashboard-analytics-billing.md` | A01 Dashboard, A12 Analytics, A14 Billing |

## Access and layout

- Domain `work.veryheard.com`. Sign in (password, magic link, Google, Apple or a passkey), two-step sign-in where the role or the organisation requires it (D-164); *Forgot password?* (D-165); screens in `sign-in-and-security.md`.
  `/select-org` when the person has several memberships; the org switcher in the sidebar changes `/o/<slug>`.
- Every page checks the membership and permission on the server; every RPC checks again in the database.
- **Sidebar** (240px, collapsible to a 64 px icon rail, D-108): org switcher; Dashboard · Inbox · Cases · My tasks · Queues & Assignment ·
  Workflows · SLAs & Escalations · Customers · Knowledge (Phase 2) · Team & Access · BPO Partners (Phase 3) ·
  Channels · Analytics · Public Profile · Billing · Settings. Items the member cannot use are hidden. On Inbox, the inbox folders open under it (D-099). Bottom: my
  availability (Online / Away / Offline), my name, role, sign out.
- Top bar on every page (D-108): search centred (cases, customers, messages; hides when scrolling down, returns
  when scrolling up, `/` focuses it) and *Ask AI* at the right, which opens the Ask Veryheard AI panel (A42–A43,
  D-106, D-107). Lists keep their own filters. Notifications (assignments, mentions, escalations) and help sit in
  the sidebar footer.
- The sidebar collapses to an icon rail with the *panel-left* button; the Ask AI panel collapses with
  *panel-right* (D-108).
- Setup banner on every page while the setup checklist (A00) is incomplete: "Setup isn't finished. Finish it so
  customers see your full profile and your team can help."
- Common rules: lists show active items with "Show inactive"; referenced items are deactivated,
  not deleted (D-057); every change is audited (D-058); errors become plain messages; drawers for create / edit
  with unsaved-changes warning; confirm dialogs say exactly what will happen.

## API

Workspace endpoints live under `/v1/orgs/{org_id}/…` (`docs/contracts/http/paths/workspace.yaml`,
`billing.yaml`). The web app's server components call them with the member's token; the org id in the URL is
for routing only — commands derive the organisation from the row (`docs/architecture/tenancy-and-permissions.md`).

## Not included unless asked

Custom report builder, workforce management for company teams (BPO has its own, Phase 3), SLA credits and
penalties, multi-brand workspaces (Enterprise later).
