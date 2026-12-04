# Inbox, chats and cases

Rules: `docs/features/conversations/`, `docs/features/cases/README.md`, `docs/features/service-levels/README.md`.

## Chats

**C10 Chats** — P0 (pinned row P1). Header as every tab (D-067): large title "Chats" with the scan-QR action, then the
search field "Ask or search" (opens C11, D-082). No pinned Veryheard AI row since D-081: the AI lives on Home. Optional row of pinned companies (P1, up to 8 logo squares). List of `ConversationRow`s sorted by last activity: logo, company name,
verified badge, last message preview ("You: …" for own messages, "Case FWM-1042 resolved" for milestones),
time, unread count, muted icon, and a small `warning` dot when a case there needs the customer's action.
States: first-time empty ("No company chats yet" — "Scan a company's code, or tell Veryheard AI on Home what happened." with
`Scan a code`),
loading skeleton, offline banner. Swipe (mobile): archive, mute; long press → C12.

**C11 Search** — P0 (D-066, D-090, D-097). One search for companies, the customer's chats and their cases, typed in
the Dock (no separate search bar). *Before typing* (Dock tapped): a panel right above the keyboard with Recent (✕
removes one), Your companies (logo squares) and Browse (category tiles), so most people never type. *While typing a
name*: suggestions grouped Companies · Your chats · Your cases, matched letters in bold, ↖ fills the query, and *Ask
Veryheard AI* last ("I can find any business"). *Typing a sentence*: *Ask Veryheard AI* first (C15 typing). Send in
the Dock = search → C21.

**C12 Chat options sheet** — P0. Pin / Unpin (P1), Mute (1 h, 8 h, 1 week, always), Archive, Block company
(confirm sheet explaining what blocking does), Report (→ C61 with the company preselected).

**C13 Archived chats** — P1. Same rows; unarchive by swipe or menu. A new message unarchives automatically.

**C14 Veryheard AI** — P0 for the pilot (M8–M9, D-073). Spec: `docs/features/veryheard-ai/README.md` §2. A chat with header "Veryheard AI ·
AI assistant" (D-096) (Veryheard logo, rounded square), the disclosure line, one question at a time with quick
replies (`FilterChip`), `TypingIndicator` while it writes, and two cards: `ChatCard/Company match` (on / not on
Veryheard, source of each detail) and `ChatCard/Case draft` (Edit / Send case). Frames: welcome, company found online
(not on Veryheard), no listing found (the customer gives the number, D-075), company on Veryheard (handover), details
with photos, case summary, case sent (waiting for the company; the AI says it will call to check the number, D-077).
Also: started from a profile (company already chosen, D-078). Also drafted (2026-11-24): customer rejects the match, call
result "number belongs to another business", talk to a person, refusal, AI unavailable; and for the AI-first app: read
from your photo (D-083), voice listening (D-086), sign in to send (D-087).

## Conversation

**C30 Conversation** — P0. The heart of the app.

- Header: back, logo, company name, verified badge, status line ("Replies in about 1 h · Open now" or "Closed ·
  opens 8:00 am"), a chip "2 open cases" when there are any (→ C40 filtered to this company), more menu (C12 items
  - "Company profile").
- Company not on Veryheard yet (D-069): `UnclaimedBadge` instead of the status line, a neutral banner ("<company>
  hasn't joined Veryheard yet. What you send here is added to your case and reaches them when they join."), own
  messages show one tick until the company joins.
- First contact: before the first message, a `SharingNotice` card (D-008, D-095): "Fernway will see your name
  only." with the switch "Also share my email"; then the company's welcome message.
- Veryheard AI for the company (D-146): when the company has its AI agent on, its answers come from "Veryheard AI
  for <company>" with the *AI assistant* tag and the company logo with an AI badge; the first one says a person
  from the team checks its answers and that the customer can ask for a person at any time. A hand-off shows the
  fixed text "I've passed this to the <company> team. A person will reply here." Replies an agent sent from an
  AI draft show the agent's name.
- Messages: incoming / outgoing bubbles; grouping by sender and time; date separators; reply-to quotes;
  reactions; images and documents; status on own messages (sending, sent, delivered, read, failed with "Tap to
  retry"); "edited" label.
- Structured items inside the chat: `CaseChip` when a case is opened ("Case FWM-1042 opened · Missing item"),
  public case updates as cards with the case number, info-request cards with `Provide details`, the resolution
  prompt card ("Fernway marked FWM-1042 resolved. Is it sorted?" `Yes` / `No`), system lines ("Grace from
  Support joined").
- Composer: `+` (C32), text field, camera, send. Above it when relevant: after-hours notice ("Fernway replies
  from 8:00 am. You can still write now."), offline notice.
- States: loading older messages, empty new chat, blocked ("You blocked Fernway" + `Unblock`), company not
  reachable (composer disabled with reason), long company name, very long message, many attachments.

**C31 Report an issue** — P0. Sheet: what kind of issue (the company's customer-selectable case types), short
title, details, add photos or documents, "Include recent messages" (→ C36). Submit → confirmation "Case
FWM-1042 opened. We'll keep you posted here." with `View case`.

**C32 Attach** — P0. Photo library, Camera, Document. Shows limits ("Up to 10 MB per photo, 20 MB per document").

**C33 Message actions** — P0. Reply, Copy, React (6 quick emojis), Edit (own, within 15 min), Report message.

**C34 Media and document viewer** — P0. Full-screen image with pinch zoom, document preview or download, share.

**C35 Voice note** — P2 (Q-022). Hold-to-record, slide to cancel, playback bubble. Sketch only.

**C36 Choose messages for a case** — P1. Multi-select mode on the conversation with a counter and `Add to case`.

## Cases

**C40 Cases** — P0. Filter chips: `Open` (default), `Action needed`, `Resolved`, `Closed`. `CaseCard`: company logo
and name, case number, title, `StatusPill` with the customer label, "Updated 2 h ago", ETA line when present.
Sort: action needed first, then latest update. Empty state per filter.

**C41 Case detail** — P0. Answers the three questions in the top half of the screen.

- Header: back, case number, more menu (Copy case number, Withdraw case, Report).
- Waiting for company (`pending_company`, D-069): pill "Waiting for company", `JoinTracker` in place of the
  progress bar (written → number checked by phone → link sent → they join → they reply), calls and notices in the activity, actions *Other ways to reach them* and *Withdraw case*; no Who / When.
- Title, company row (tap → the conversation), `StatusPill`.
- `ProgressTracker`: Received → Assigned → In progress → Resolved → Closed; variants for "Action needed from
  you" (step 3 highlighted with `warning`) and "Reopened".
- **Who**: "Grace · Support team" (or team only, per company setting).
- **What's happening / next**: the stage's standard milestone ("Out for delivery", D-104) and, when the customer must
  act, a prominent `Provide details` block.
- **When**: "Last update 2 h ago"; `EtaLine` "Expected by Fri 22 Nov · based on Fernway's 48-hour service
  target" only when an ETA exists; nothing otherwise.
- **Activity**: timeline of milestones and public updates, newest first, each with time; customer replies under
  an update; reactions.
- **Shared files**: thumbnails / documents the customer or company shared on this case.
- Bottom action bar, depending on state: `Reply about this case`; `Provide details`; `Yes, it's fixed` / `No,
  it isn't`; `Reopen case` (within the window, with the deadline: "You can reopen until 3 Dec"); `Rate your
  experience`.
- States: merged ("Merged into FWM-1042" with link), withdrawn, closed unconfirmed, waiting for partner (shown as
  In progress), long title, no owner yet ("Waiting to be assigned").

**AI-first variants (D-084, D-085, D-088)**: C31 opens an AI draft built from the chat (the form is behind *Edit*);
C41 shows the "Summary by Veryheard AI" box and, when a customer-visible reply target passed, a nudge card with *Send a
reminder*; C42 shows "Check by Veryheard AI" when something the company asked for is missing (*Send anyway* stays).

**C47 Ask about this case** — P0 (pilot, D-085). Sheet from C41: answers from the case's public updates only,
suggested questions as chips, AI composer "Ask about this case". Never a date the company did not give.

**C42 Provide details** — P0. The company's request: message, requested fields (text, number, date, choice,
photo, document), submit. After submit: "Sent to Brightfield Solar" and the case returns to In progress.

**C43 Is it fixed?** — P0. Sheet from the resolution prompt: `Yes, it's fixed` closes and offers rating;
`No, it isn't` asks why (short options + free text) and reopens.

**C44 Rate your experience** — P0. 1–5 scale with words (Very poor … Excellent), optional comment, `Send`.
Skippable. One rating per resolution.

**C45 Reopen case** — P0. Reason (required), optional attachment, `Reopen`. Past the window: explains and offers
`Start a new case` linked to the old one.

**C46 Add earlier cases** — P1 (Q-013). When a verified number matches a company's earlier WhatsApp or website
chats: "We found 2 earlier chats with Fernway. Add them to Veryheard?" `Add` / `Not now`.

## Notifications

**C50 Notifications** — P0. Grouped Today / This week / Earlier. Types: new message, case opened, owner
assigned, update published, details requested, expected date changed, resolved — please confirm, reopened,
safety notices. Each row has an icon in a rounded square (D-067). Unread dot; `Mark all as read`. Tap opens the target. Empty: "Nothing new."

## State library

**C99 States** — P0. One frame per shared state: offline banner, reconnecting, skeletons (chats, messages,
cases, case detail), generic error with retry, session expired, rate limited, camera / photo permission denied,
file too large, unsupported file type, upload progress, sending and failed bubbles, maintenance banner.

## API used

`/v1/conversations`, `/v1/conversations/{id}/messages`, `/v1/cases`, `/v1/cases/{id}` and actions,
`/v1/notifications`, `/v1/uploads`, `/v1/attachments/{id}/url`. Realtime topics `user:<id>`,
`conversation:<id>`. Contract: `docs/contracts/http/paths/`.
