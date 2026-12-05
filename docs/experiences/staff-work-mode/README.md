# Staff work mode in the Veryheard app (D-102)

Staff use the same Veryheard app (web `/work/*` in Phase 1; Flutter from M25, D-176) to work from their phone. Rules:
`docs/features/identity-and-membership/README.md`, `docs/features/conversations/data-layers.md`.

## A30–A34 Work mode in the Veryheard app (D-102)

The staff side of the customer app (web `/work/*` and Flutter), for members on a phone. **A30** *Switch to* sheet
from the avatar: Personal and each workspace (the two-step check first for roles that need it, D-164). **A31** work inbox: Chats ·
Cases · Tasks; Chats filtered Mine · Unassigned · Mentions, rows as A02; availability (Online / Away) at the
bottom. **A32** chat: messages and internal notes in one stream, the case strip (number, state, service target),
the composer with Reply / Internal note (phone label "Team only") and the AI draft when the company AI agent is on
(M11, D-147), with *Approve* / *Correct* on AI answers sent in *Answer, then review*; more: assign to me,
transfer, create case, close. **A33** case: state, service target, customer, stage (within the workflow), owner,
AI summary, activity; *Publish update*, *Resolve*, more: request details. **Tasks** is A16; collaborators see only
Tasks. **A34** *Open this on a computer* for everything else (dashboard, analytics, setup, configuration, team,
billing, settings, exports, bulk actions, BPO), with *Email me the link* and *Copy link*. Rules: workspace RPCs
and staff views only; internal notes only in work screens; work data cached apart and wiped on switch, sign-out
or membership removal; push text never includes message or note content. Figma: page 20, row 5.

## A16 My tasks `/o/[org]/tasks` (M4)

In the Veryheard app (work mode → Tasks, D-102) and on the web: a list for collaborators and agents, grouped Overdue · Today · Later, plus Done today; task detail with
the case summary the assignee may see; mark done, or *I can't do it* with a reason (back to the case owner, Q-031);
approve or reject with note on approval tasks; checklist (Q-031); internal note; add evidence photo. Push and email
reminders for due tasks (M6).

## Engineering rules

- Work screens live in their own module (`apps/customer/app/work/`, `apps/mobile/lib/work_mode/`) with
  their own data layer and cache; they call only the workspace endpoints listed in
  `docs/contracts/http/paths/workspace.yaml` under the tag `work-mode`.
- The work cache (Flutter: encrypted drift database; web: memory only) is wiped on switching to Personal,
  switching account, sign-out, and when `GET /v1/me` no longer lists the membership.
- Internal notes appear only inside work screens; they never reach a customer route, the personal cache,
  a notification, the app switcher preview (privacy overlay on iOS **DEFAULT**) or a widget/extension.
- Roles that need two-step complete the two-step check (passkey or authenticator code; C09 layout) before the switch; `private.aal2()` must be true (D-164).
- Every screen shows "Work · <company>" under the status bar.
