# Veryheard AI

The customer app's front door (D-068, D-081, D-089) and the AI features around it. Platform:
`docs/architecture/ai-platform.md`. Safety rules: `safety-rules.md`. Customer screens:
`docs/experiences/customer/home-and-veryheard-ai.md`. Companies that are not on Veryheard:
`docs/features/companies-and-claims/README.md`. Veryheard AI working **for a company** (answering its
customers from its own knowledge, with agent review and hand-offs, D-146–D-150): `company-agent.md`. A company's
team of several AI agents, each with its own role, knowledge, tools and place of work (D-153–D-159): `ai-agents.md`.

## What it is

**Veryheard AI** is the customer app's front door: it opens on Home (D-081; until 2026-11-24 it was the pinned first chat in Chats, D-068). It helps people who cannot scan a
company's code, or do not know whether the company is on Veryheard. It asks what happened and which company it was,
finds the company, gathers the details, drafts the case and, once the customer confirms, sends it.

- **Company on Veryheard** → the AI hands over: it opens the customer's chat with that company and posts the
  confirmed summary as their first message (and opens a case through `report_issue` when they are reporting a
  problem). From then on the company's normal workflow applies.
- **Company not on Veryheard** → Veryheard still takes the case (D-069). The system creates an **unclaimed**
  company profile and opens the case in state `pending_company`. The AI looks up the company's published phone
  number (D-075), **calls it** to confirm it belongs to the business and to invite the business to claim its profile
  so it can resolve the customer's complaint (D-077), then texts the **case link** (D-070). The company can read the
  case only after it **claims** its profile: signs up and enters a code sent to its confirmed number or to its
  work email (D-071, D-100). Claimed companies start with a 7-day free trial (D-076, D-105). Once its number is confirmed, an unclaimed
  company can be found in search by other customers, who can add their own cases (D-078).

The AI proposes; the customer confirms; database RPCs act (D-072). The AI never opens a case or promises anything
on its own. The only actions it takes without a tap are the verification and reminder calls, within the limits in
§3.2. Every AI capability runs on more than one provider (D-074).

> **D-127:** calls and texts to businesses happen only in markets where they are legally cleared (Q-035).
> Elsewhere the business is reached by email to a published address and through the claim link the customer can
> share; listing in search then follows a reviewer's approval. "§3.2" above means *Reaching the company* in
> `docs/features/companies-and-claims/README.md`.

## AI-first customer experience

Veryheard is **AI-first, not AI-only**: the AI is the front door and stays with the customer through the case, and
every AI screen keeps a manual way out. D-072 holds throughout: the AI proposes, the customer confirms, RPCs act.

| Feature | Customer sees | How it works |
|---|---|---|
| **Home** (D-081, D-089–D-091, C15) | A calm canvas: greeting, live cards with the action inside (action needed, updates, nudges, unfinished drafts), suggestion chips, and the Dock (type, talk, scan). Two places only, Home and Inbox (C16: Chats · Cases), switched from the Dock; account from the avatar; past AI chats from history | `my_needs_you` view (cases with an open info request or a nudge, plus the customer's unfinished `ai_intake_drafts`), newest first |
| **Ask or search** (D-082, D-090) | Typing in the Dock shows suggestions: *Ask Veryheard AI* (carries the text into a new intake), then companies, chats and cases; the AI row is first for sentences of four or more words or with no strong match | Client-side rule; the intake starts with `p_initial_text` and any matched company id |
| **Photo intake** (D-083, C22, C14) | Scan has Code / Receipt or sign; the AI shows what it read (name, area, phone, date, receipt no., items, amount) with "from your photo" | `photo_read` capability, two vision providers; card numbers, PINs and codes masked before storage; the image is discarded unless the customer adds it to the draft; phones read from a photo are stored as `company_contact_points.source = 'customer_photo'` |
| **The AI drafts every case** (D-084, C31, C36) | *Report an issue* opens a draft built from the chat with the relevant messages linked; *Edit* shows the form | `veryheard-ai` tool `draft_case_from_conversation` reads only the customer's own conversation (customer-visible `messages`); sending calls `report_issue` and `link_messages_to_case` |
| **Case companion** (D-085, C40, C41, C47) | One-line "Summary by Veryheard AI" on cards and case detail; *Ask about this case* with suggested questions | AI service `case-companion` (Django, docs/architecture/ai-platform.md) (customer JWT) with one read tool, `get_case_public_timeline`, over `case_public_timeline`, public case fields and the public profile. No access to `internal_notes` by construction (D-014); leakage tests in pgTAP and the red-team set. No date unless the company gave one (D-018). Summaries are cached per case event |
| **Check before sending** (D-085, C42) | "Check by Veryheard AI" lists what the company asked for that is still missing; *Send anyway* stays | Compares the info request's fields and message with the customer's answer; advisory only |
| **Voice input** (D-086) | Mic in the AI composer and Home prompt; Listening state; the transcript lands in the field to edit | `speech_to_text` capability, two providers; audio streamed, never stored; English only (D-079) |
| **Try before sign-in** (D-087, C15 first run, C14 sign-in sheet) | Home works signed out; sign-in is a sheet at *Send case*; the draft continues | Anonymous Supabase session; invisible CAPTCHA before the first AI reply; limits **DEFAULT** 10 AI messages, 2 web lookups, 1 draft per device per day; `submit_intake` requires a non-anonymous user; on sign-in the draft moves to the signed-in user; unsent anonymous drafts deleted after 7 days; no calls or texts before a signed-in Send case |
| **Nudges and reminders** (D-088, C15, C41) | "No reply from Fernway yet · reply target passed 2 h ago" with *Send a reminder* | Only for customer-visible targets, else after 3 business days without a public update **DEFAULT**; RPC `send_case_reminder(p_case_id, p_client_id)` adds a public `case_events` row and notifies owner and supervisor; one per 24 h, three per case, not for `pending_company`; never touches SLA clocks or escalation |

Metrics to add to `docs/features/reporting/README.md` with M9: share of cases started from Home, photo-read acceptance rate, voice use,
sign-ups at Send case, companion questions per case, reminders per case and the company reply rate after a reminder.

## Intake rules

- One question at a time; at most 6 questions before the summary **DEFAULT**; the customer can always type
  instead of tapping.
- Order: what happened and which company → which company exactly (match card) → when, reference numbers,
  photos → what the customer wants (replace, refund, repair, something else) → the case draft card.
- Company match: database first (`search_companies`: claimed, listed unclaimed, the customer's own unclaimed),
  then `lookup_business_online` (web search providers and Google Places, D-075, D-119), then the customer's
  own contact details as fallback. Every detail shows its source ("found online · business listing", "from your
  photo", "from you").
- **Send case** is the only way anything leaves Veryheard; it needs a signed-in (not anonymous) customer.
- If AI is unavailable on every route or switched off: the chat says so, keeps the customer's message to answer
  later **DEFAULT**, and offers *Scan a code*, *Search companies* and *Talk to a person*.
- *Talk to a person* moves the conversation to the Veryheard support queue (human staff); used for account,
  safety and app problems, never to argue a company's case.

## Ask Veryheard AI in the workspace (D-106, D-107)

Owners and admins describe the business or a change in plain words; the AI proposes a list of changes
(before → after) and nothing is saved until *Apply*. Rules:

- Proposes only what the person's role may do; changes needing `aal2` still ask for it.
- Never changes plans or payment methods and never deletes anything **DEFAULT**.
- Reads configuration only (settings, workflows, queues, templates, the milestone list), never customers,
  conversations, cases or notes **DEFAULT**.
- Workflow changes land in a draft that still needs a sandbox run and *Publish*.
- Customer-facing words come only from the standard milestone list (D-104); drafted message texts (welcome,
  after-hours) are shown for approval.
- Applied changes go through the normal commands in one transaction and are audited "<person> with Veryheard AI".
- Capability `setup_assist`, two routes (D-074). Proposals expire after 24 hours **DEFAULT**.

## Veryheard AI for companies (M11, D-146–D-150)

When a company switches it on, Veryheard AI answers the company's customers on its behalf in the app, the widget
and WhatsApp, from the company's knowledge and the customer's own history with that company; an agent reviews
every answer, either before it is sent (*Approve first*, the default) or after (*Answer, then review*, only for
knowledge the company trusts); it hands off to a person by itself when it cannot help, and it analyses every
incoming message. Spec: `company-agent.md`.

Since D-153 this is a **team of AI agents** working next to the company's people: *Front desk*, *Specialists*,
*After-hours cover* and a team-facing *Copilot*, each searching only its own knowledge collections, calling only
the read-only tools it was given, working in the queues, channels and hours it was assigned, and earning
autonomy through tests. Spec: `ai-agents.md`.

## Staff AI assist (M11; D-150 answers Q-030, D-160 answers Q-047)

Reply drafts ("AI draft · check before sending") and conversation summaries ship in M11 with the company AI
agent (Copilot). Suggested case fields and categories, duplicate suggestions and task briefings ("What you need to
know") also ship in M11 with the Case assistant, and article drafts with the Knowledge curator (D-160; `ai-agents.md`
§3.8). Rules: in *Approve first* nothing is sent until the agent presses Send; uses only what the member
may see; reply drafts from the public layer only (D-099, D-122); behind a company setting; metered as AI
credits.

## Your own AI providers (M11, D-179)

A company may add API keys from its own accounts with Anthropic, OpenAI or Google Gemini (A59). Its AI agents and
team AI then keep working on those keys when the month's Veryheard AI credits run out, or use them first if the
company chooses; the provider bills the company. Same prompts, masking, layer rules and checks; never for
embeddings, moderation or the customer-side Veryheard AI. Spec: `own-ai-providers.md`.

## Metrics

Defined in `docs/features/reporting/README.md` → Veryheard AI and claims.
