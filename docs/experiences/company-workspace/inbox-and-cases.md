# Workspace: inbox and cases

Rules: `docs/features/conversations/`, `docs/features/cases/README.md`, `docs/features/service-levels/README.md`.

## A02 Inbox `/o/[org]/inbox` (M3)

Folders (Mine, Unassigned, Mentions, All open, each queue, Closed) in the sidebar under Inbox, then three columns
(docs/design/foundations/layout-and-platforms.md, D-099): list | conversation | context. List row: customer name, channel icon, preview, unanswered time, assignee avatar, SLA badge of the
linked case. Conversation: messages and internal notes in one stream (notes in `internal-*` style), linked case
chips, delivery states, WhatsApp window indicator. Composer modes Reply / Internal note (docs/features/conversations/data-layers.md),
attachments, macros (Phase 2), AI summary and AI draft (M11 with the company AI agent, D-150; drawn in Figma, D-099). Actions: claim, transfer (person or queue), close, mention,
create case from selected messages, link to an existing case, mark spam, restrict customer. Context panel:
contact (shared fields only), open and past cases, tags, quick `Create case`.
Rules: a note can never be sent; replying outside the WhatsApp window needs a template (M11).

**Company AI agent in the inbox (M11, D-146–D-149;** spec `docs/features/veryheard-ai/company-agent.md`**)**

- List rows show analysis chips (intent, urgency) and an AI marker: "AI answering · Returns", "AI draft ready",
  "AI answered · review", "Handed off by AI" (D-153: the marker names the AI agent holding the conversation).
- *Approve first*: the draft sits in the composer as "AI draft · check before sending" with *Sources* (the
  articles, profile fields and case events it used), *Send* (⌘ Enter), *Edit*, *Discard*.
- *Answer, then review*: AI answers appear in the stream as the company's AI ("Veryheard AI for <company>"),
  with the agent's name and version for staff ("Returns · v3") and a review bar: *Approve*, *Correct*, *Flag*,
  *Why did the AI say this?*.
- A pass between AI agents shows as a note in the stream: "Front desk passed this to Returns" (D-156).
- Hand-offs: the internal hand-off note sits in the stream in note style, labelled "Veryheard AI", with a
  prefilled *Create case*.
- Context panel: the latest analysis (topic, likely case type, missing details, related cases).

*Create case* is filled by the Case assistant (D-160) when one works in the queue: suggested case type, title,
fields and linked messages, each marked "Suggested"; the context panel shows duplicate and related cases.

## A45 AI review `/o/[org]/inbox?folder=ai_review` (M11)

A sidebar folder under Inbox: AI answers already sent that wait for review, drafts waiting for approval and
drafts whose WhatsApp window is closing, oldest first with the review target. Row: customer, channel, AI agent and version, the AI
answer, sources count, confidence, due time. Filter by AI agent. Opening a row opens the conversation with the review bar. Bulk
*Approve* is allowed only for answers whose sources are all *may answer on its own* articles **DEFAULT**.
Supervisors also see a *Knowledge gaps* tab: hand-offs with reason "not in knowledge" grouped by topic, with
*Write an article*.
Keys: R reply, N note, C create case, T transfer, E close, J / K next and previous, ⌘ Enter send **DEFAULT**.

## A49 Why did the AI say this? (drawer from A02 and A45, M11, D-155)

For one AI answer or draft: the AI agent and version; the message analysis; each knowledge search (the query and the
top sources with collection and score; internal article titles only for staff who may see them); tools called; the
checks (sources from this turn, in scope, D-147 conditions, answer check) with pass or fail; the decision and its
reason. Actions: *Open article*, *Flag this answer*, *Add a test from this* (opens A48 Tests with the question).

## A03 Cases `/o/[org]/cases` and case detail `/o/[org]/cases/[caseNo]` (M4, M5)

List: case number, title, customer, type, severity, state, stage, owner, queue, SLA badge, ETA, last public
update; saved views; filters for every column; bulk assign (with `cases.assign`). Detail: header (number, title,
state chip, stage picker limited to allowed transitions, owner picker, SLA badges per clock, ETA with "change"
asking for a reason), activity (public messages, updates, internal notes, milestones), tasks, details and custom
fields, customer, linked messages, history (all `case_events`). Actions: publish update, request details (form
builder: fields and documents), resolve (resolution code, root cause, optional public message), close unresolved,
merge, split, reopen, add task, restricted note, "Let Veryheard support view this case" (docs/features/platform-governance/README.md).
Rules: no deletion; transitions per docs/features/cases/README.md; sandbox cases marked and hidden from customers and metrics.

## v3 additions

- Staff search (top bar) uses keyword + semantic search within the member's scope (`search.semantic`); results
  never include rows the member cannot see (D-122).
- Collision warning: "Grace is replying" when another member types in the same conversation.
- Pinned messages (up to 5 per conversation) and saved replies are staff-only.
