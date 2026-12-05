# Workflows and routing

Companies build workflows that mirror their own operations; what customers see is the same at every company
(D-104).

## Workflows, stages and versions

- A **workflow template** belongs to one company and one or more case types. It has versions; only one version
  is `published` at a time; a published version never changes (D-015).
- A version has ordered **stages**. Each stage maps to exactly one system state (`assigned`, `in_progress`,
  `waiting_customer`, `waiting_partner`, `resolved`) and may have: a standard milestone shown to the customer
  instead of the state label, picked from Veryheard's list ("Technician visit booked"; never free text, D-104), required fields before leaving it, a task checklist created on
  entry, an approval (role or person) before leaving it, and allowed next stages.
- A new case takes the published version of its case type's template and keeps it. Publishing a new version does
  not move existing cases unless an admin migrates them explicitly (each migration logged).
- **Draft → test → publish**: admins test a draft on sandbox cases (flag `is_sandbox`, excluded from metrics and
  never visible to customers) before publishing. Rollback = publish the previous version again as a new version.
- A default template per company is created at onboarding: Received → Assigned → In progress → Resolved. Other
  workflows start from a Veryheard template for the company's industry and are then edited (D-104 **DEFAULT**).
- **Version numbers**: the first publish is version 1; editing a published workflow starts a draft of the next
  number (version 4 while version 3 is live). Publishing it makes it the version new cases use; open cases stay on
  the version they started with.
- **The company's stages, Veryheard's words (D-104)**: stage names, order, fields, tasks and approvals are the
  company's own; what customers see (states, progress bar, standard milestones, automatic messages) is the same at
  every company.

## Standard milestones (D-104)

Veryheard keeps one list of customer-facing milestone words (`app.public_milestones`, console S13 →
Standard milestones and templates), for example *Out for delivery*, *Technician visit booked*, *Waiting for
parts*, *Replacement on the way*, *Refund sent*, *Ready for collection*. Each milestone lists the system states
it may be shown with. A company picks; it never types customer-facing labels. A company may ask Veryheard to
add a milestone; once reviewed it is added for everyone **DEFAULT**.

## Ownership, queues and routing

- One owner per case (D-016): a membership with `cases.own` (or a BPO agent under a grant). Unowned cases sit in
  their queue ("Unassigned").
- **Queues** hold work by type, branch, channel or skill. A case and a conversation each have one queue.
- **Routing** (M10): rules in order; first match sets the queue; then assignment by `manual` (claim from queue),
  `round_robin` among available members, or `least_loaded` (fewest open owned cases, respecting a capacity).
  Availability: `online`, `away`, `offline` set by the agent; offline agents get nothing new.
- **AI hand-offs (D-148)** go through the same rules with reason `ai_handoff`; rules may match the message
  analysis (topic, likely case type, urgency, sentiment, needs a person, D-149). The AI never routes outside the
  rules the company set.
- Reassignment requires `cases.assign` (or the owner handing over) and a reason when the case is escalated.
  Reassignment never resets SLA timers (D-017).
- Supervisors can **take over** an escalated case (`assign_case` to themselves), logged with reason.

## Validation rules for a workflow version (checked by `app.org_publish_workflow`)

- Every stage is reachable from the first stage; at least one stage maps to `resolved`.
- Each stage maps to exactly one allowed state (`assigned`, `in_progress`, `waiting_customer`,
  `waiting_partner`, `resolved`).
- A stage's milestone (if any) allows the stage's state.
- Required fields exist in the company's custom fields; approval roles exist and are active.
- A sandbox run of the draft has completed since the last edit (A05).
- Publishing never changes open cases; migrating cases to a new version is an explicit, logged admin action.
