# Home and Veryheard AI

Rules: `docs/features/veryheard-ai/README.md`, `docs/features/veryheard-ai/safety-rules.md`.
Figma: page 10 rows 2–5 (`docs/design/figma-index/screens/10-customer-mobile.md`).

## Home

**C15 Home** — P0 (pilot). Principles in `docs/design/README.md` §0 (D-089). A calm canvas anchored to the bottom.
Top: history (past AI chats) left, the customer's avatar right; nothing else. Bottom up: the **Dock** (Inbox with
badge · "Ask or search" · camera · mic); one row of suggestion chips (Report a problem, Scan a receipt, Where's my
case?, Find a company — they change with context); **live cards** (*Needs you* · See all; D-091), each with its one
action; the greeting ("Good morning, Maya", then one line: "Two things need you. Or tell me what went wrong.").
States: typing (the space above the Dock becomes suggestions: *Ask Veryheard AI* first, then companies, chats, cases;
the mic becomes send), listening (words appear large on the canvas, ✕ / ✓ in the Dock; D-092), first run signed out
(D-087: "What went wrong?", trust line, chips, Dock without the Inbox button, *Sign in* top right), nothing needs you
(no cards; the greeting line says so), AI unavailable (the Dock field says so; chips offer Scan, Search, Talk to a
person).

**C16 Inbox** — P0. Company chats and cases in one place (D-090). Title "Inbox", bell (→ C50) and avatar; a *Chats ·
Cases* switch; then the C10 list or the C40 cards; the Dock (Veryheard AI button · "Ask about your cases" · camera ·
mic). The C10 and C40 frames are now the two halves of Inbox.

## The Veryheard AI chat

- **How the chat appears** (Figma page 10, row 3). The customer starts on Home (C15) and uses the Dock: they type
  and send (or tap *Ask Veryheard AI* in the suggestions), talk (mic → ✓) or scan a receipt or signboard (camera).
  The chat (C14) then opens full screen with their words or photo as the first message, and the AI answers. The
  same chat also opens from a live card's *Continue* (an unfinished draft), from *Past AI chats* (top left of Home),
  from a suggestion chip, and from a company profile's *Report a problem to them* (company already chosen). The back
  arrow returns to Home; an unfinished chat stays as a *Continue* card.
- **The journey, one chat at different moments**: (1) the AI finds the company and shows it with sources — on
  Veryheard it hands over to that company's chat; not on Veryheard it was found online, given by the customer or read
  from a photo; (2) a few details, one question at a time; (3) the case to check, with *Edit* and *Send case*;
  (4) sign in with Apple, Google or email, only if signed out (D-087, D-094); (5) sent: the AI says what happens next,
  and the waiting chat and case follow (§2.2).
- Avatar: the Veryheard logo in a rounded square (it is a thing, not a person, D-067). Name "Veryheard AI",
  subtitle "AI assistant" (D-096).
- The first system line in every new session: "Veryheard AI is automated and can make mistakes. You check
  everything before it's sent."
- Opening message: "Hi <first name>. I'm Veryheard AI. Tell me what went wrong and which company it was. I'll get
  your case to them, even if they're not on Veryheard yet." Quick replies: *I can't scan the code*, *Report a
  problem*, *Find a company*, *Question about Veryheard*.
- **One question at a time**, each with quick replies where the answers are predictable. Order: what happened and
  which company → which company exactly (match card) → when, reference numbers, photos → what the customer wants
  (replace, refund, repair, something else) → the summary card. At most 6 questions before the summary
  **DEFAULT**; the customer can always type instead of tapping.
- **Company match card** (`ChatCard/Company match`): shows exactly what the AI understood, with the source of every
  detail. On Veryheard: logo, verified badge, reply time, "Continue with <company>". Not on Veryheard: initials in a
  rounded square, category and area, "Not on Veryheard yet", and the phone the AI found ("Phone +1 206 555 0177 · found
  online, business listing"); actions "Yes, that's them" / "No, it's another business".
- **No listing found** (fallback, D-075): the AI says so and asks the customer for the company's phone or email; the
  card then shows "· from you". The customer can also add a number when the one found online is wrong.
- **Case draft card** (`ChatCard/Case draft`): company, what happened, what you'd like, photos, the sharing line
  ("They see your name only after they join", D-095), actions **Edit** and **Send case**.
  Edit opens the fields as a form. Nothing leaves Veryheard before Send case.
- **After sending** to a company not on Veryheard: a "Case opened · QSH-1001" card, then "Done. We'll call Quayside
  Hardware to check it's their number, then text them a link to your case. They need to join Veryheard to read it.
  I'll tell you when they do." Quick replies: *View case*, *Open chat with <company>*, *Start another case*.
- **Call results reach the customer**: "We called Quayside Hardware and they confirmed the number"; or "The number we
  found belongs to another business. Do you have their number?"; or "We couldn't reach them by phone, so we sent
  the link by SMS."
- **Talk to a person**: the more menu and the words "agent", "person", "human" offer it. The conversation moves to
  the Veryheard support queue (human staff, normal workspace). Used for account, safety and app problems, never to
  argue a company's case. A person from support joins in the same chat ("Amina from Veryheard support joined
  the chat") and the header changes to "Veryheard support · A person is replying"; *Back to Veryheard AI* returns.
- **The customer rejects the match**: the AI thanks them and offers the next-best matches as quick replies, plus *None
  of these*, which leads to the no-listing path (ask for the number). A rejected match is never used for the case.
- **Refusal**: requests about private people, off-topic or abusive requests get one short sentence saying what it
  can't do, then the way back ("Do you want to send your case to Quayside Hardware instead?").
- Typing state: `TypingIndicator`. If the AI is unavailable on every provider (D-074) or switched off, the chat says
  so, keeps the customer's message to answer when it is back **DEFAULT**, and offers *Scan a code*, *Search companies* and *Talk to a person*.

## API used

`POST /v1/ai/sessions`, `POST /v1/ai/sessions/{id}/turns` (SSE), `GET /v1/ai/sessions`,
`GET /v1/ai/drafts/{id}`, `PATCH /v1/ai/drafts/{id}`, `POST /v1/ai/drafts/{id}/submit`,
`POST /v1/uploads` (photos), `GET /v1/me/needs-you` (live cards). Contract: `docs/contracts/http/paths/ai.yaml`.
