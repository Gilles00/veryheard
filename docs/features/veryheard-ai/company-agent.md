# Veryheard AI for companies (the company AI agent)

Decisions: D-146 (what it knows and where it answers), D-147 (review modes), D-148 (hand-off), D-149
(message analysis, WhatsApp), D-150 (ships in the pilot, M11). Safety rules: `safety-rules.md`. Platform:
`docs/architecture/ai-platform.md`. Data: `docs/contracts/data/ai-and-vectors.md` → Company AI agent.
Screens: `docs/experiences/company-workspace/inbox-and-cases.md` (A02, A45, A49) and `configuration.md` (A08, A44,
A46–A48).

> **Several AI agents (D-153–D-159).** A company now runs a team of AI agents, each with its own role, knowledge
> collections, tools, place of work and mode: `ai-agents.md`. This file is the rule set **every customer-facing AI
> agent** follows. Where it says "the AI" or "the agent", read "the customer-facing AI agent answering this
> conversation". Company-wide limits are the **company AI policy** (A44); each agent's own settings are in A48.

## 1. What it is

Customer-side Veryheard AI gets a customer to the right company (`README.md`). The **company AI agent** is the
same Veryheard AI working for one company: it answers that company's customers on the company's behalf, in
the customer's own context, from what the company has taught it. When it cannot help, it hands the customer
to a person by itself. An agent reviews every answer it writes.

| Customer writes on | Who answers first | What staff see |
|---|---|---|
| The company's chat in the Veryheard app or web (including after a Veryheard AI handover) | Veryheard AI for the company, per the company's mode | Conversation with AI drafts or sent AI answers, analysis chips, hand-off notes |
| The website widget | Same | Same |
| The company's WhatsApp number (M11) | Same, inside Meta's customer service window | Same, with the window indicator |
| Email (M18) | Same rules, added with the channel | Same |

AI agents are **off** until an owner or admin switches AI on in the company AI policy (A44, *Settings → AI
policy*) and publishes at least one AI agent (A46–A48). It never talks to
customers of another company and never uses another company's data.

## 2. What it knows

### Company knowledge (taught by the company)

Each AI agent searches only the knowledge collections and standard sources in its live version, and a
customer-facing agent only public ones (D-154, `ai-agents.md` §3.2). The table lists everything a company can teach.

| Source | Where it comes from | Used for customer answers? |
|---|---|---|
| Public profile | A13: name, description, branches, contact points the company published, help topics | Yes |
| Workspace settings | A15: opening hours and holidays, branches and areas, case types, languages | Yes (hours, areas, what the company handles) |
| Knowledge articles, audience **public** | A08: written by staff, or drafted by Veryheard AI from imports or from *Tell us how <company> works* (D-106) | Yes |
| Knowledge articles, audience **internal** | A08 | **No.** Hand-off notes and staff summaries only (L1) |
| Imported website pages and files | A08 → *Import*: a URL on the company's verified domain or an uploaded PDF, DOCX or TXT | Only after the extracted drafts are reviewed and published as public articles **DEFAULT** |
| Standard milestones and case states | Veryheard's list (D-104) | Yes, to explain where a case is |

- Each public article has an *AI use* setting: **Draft only** (default) or **Veryheard AI may answer from this
  on its own** (needed for *Answer, then review*, D-147).
- Articles have owners, versions and an optional review date; an expired article is not used until it is
  reviewed again **DEFAULT**.
- Imports re-check their source weekly **DEFAULT**; a change creates a new draft version for review and never
  updates a published article by itself.
- Price lists, stock levels or order status that change by the hour are **not** knowledge: those answers wait
  for integrations (M18) and are handed off until then.

### Customer context (this customer, this company)

The customer's messages in this organisation's conversations, their cases with this company (state, stage
milestone, public updates, open information requests, any customer-visible target) and the name they share
with the company (D-095). All L0. Never: internal or restricted notes, tasks, other customers, other
companies, the customer's AI intake chat with Veryheard (unless the handover posted its summary into this
conversation), or anything the customer has not shared with this company.

A WhatsApp or widget contact and an app account are separate contacts unless the company merged them (A07);
the AI sees only the contact it is talking to.

## 3. Review modes (D-147)

Each AI agent sets its mode in A48, optionally per channel and per case type, within the highest mode the company
AI policy allows (A44, D-157).

| Mode | What the customer gets | What the agent does |
|---|---|---|
| **Off** | The company's usual welcome and after-hours messages; people reply | Nothing new (analysis is off too) |
| **Approve first** (default) | Nothing from the AI. A person sends the reply, usually the AI's draft | The draft appears in the composer with its sources: *Send*, *Edit*, *Discard*. In the app it is labelled "AI draft · check before sending" |
| **Answer, then review** | The AI's answer at once when every condition below holds; otherwise as in *Approve first* | Reviews sent answers in **AI review** (A45): *Approve*, *Correct*, *Flag* |

**Conditions for sending at once** (all must hold):

1. Every statement comes from articles marked *may answer on its own*, the company's public profile and
   settings, or the customer's own history; the model returns the source of each claim and the gateway checks
   each source id exists and is allowed.
2. Confidence at or above the company's threshold (**DEFAULT** 0.8, range 0.6–0.95).
3. The topic is not on the company's *always a person* list (**DEFAULT**: refunds, compensation or credit,
   cancellations, payments and account changes, legal threats, safety or injury, complaints about staff).
4. No promise, date, price or amount unless the cited article states it in those words (D-018).
5. The channel allows a free-text reply now (WhatsApp: window open).
6. Company and platform kill switches are on, the company has AI credits left or a working provider key of its own
   (D-179), and the customer has not asked for a person in this conversation. On the company's own key the answer
   check still needs a different provider from the writer (D-155); without one, the answer becomes a draft.

**Review rules**

- Every AI answer sent in *Answer, then review* creates a review item. *Approve* closes it. *Correct* opens the
  composer with the AI answer quoted; the agent's correction goes out as a new message (a sent message is
  never silently edited, and WhatsApp messages cannot be edited). *Flag* records why (wrong, out of date,
  tone, should have handed off) and opens the article it used for the knowledge owner.
- Review target **DEFAULT** 4 business hours; overdue items alert the supervisor. Drafts in *Approve first*
  follow the conversation's normal service targets.
- **Service targets (D-017)**: an AI answer does not stop the first-response clock; it stops when a person
  sends a reply or approves an AI answer **DEFAULT**. Reports count AI answers, approvals, corrections and
  hand-offs separately (§8).
- Switching to *Answer, then review*, lowering the confidence threshold, or marking an article *may answer on its
  own* needs `ai.manage` with two-step sign-in and is audited.
- When an agent sends a draft, the message is the agent's (sender = staff) with `payload.ai_drafted = true`;
  the customer sees the agent's name. When the AI sends, the sender is the company's AI (§6 labels).

## 4. Hand-off (D-148)

The AI hands off instead of guessing when:

- the answer is not in company knowledge or the customer's history;
- the request is custom: a quote, an exception, a visit, a change to an order or account, a decision;
- the customer asks for a person (any wording; "human", "agent", "talk to someone"), always honoured at once;
- the topic is on the *always a person* list, or confidence is below the threshold;
- the customer is upset, repeats themselves, or mentions safety, injury, harassment or legal action.

**What happens, in one transaction (`app.ai_handoff`)**

1. **Customer**: Veryheard's fixed hand-off message, from the same list as automatic messages (D-104):
   "I've passed this to the <company> team. A person will reply here." A time appears only from a
   customer-visible target (D-088). Outside business hours: "…They're closed now and open again <day, time>."
   In *Approve first* the company may switch this message off **DEFAULT** on.
2. **Routing**: the conversation goes through the company's routing rules (A04) with reason `ai_handoff` and
   the analysis as match conditions; where the queue assigns automatically (`round_robin`, `least_loaded`) an
   online agent gets it; otherwise it waits in *Unassigned* for that queue. If the conversation already has an owner, it stays with them and they are alerted.
3. **Hand-off note** (internal, L1, labelled "Veryheard AI"): what the customer wants; what is known and from
   where; what is missing; suggested case type, urgency and next step; a prefilled *Create case* button (the
   agent creates it, D-084's draft pattern). May use internal articles.
4. **Alerts**: push to the assignee or the queue's members; when nobody in the queue is online or it is
   outside business hours, also an email to the company's support address and to the people named in A44.
   If nobody claims it within **DEFAULT** 30 business minutes, the supervisor is alerted. One alert set per
   conversation per hour **DEFAULT**.

The AI keeps the conversation quiet after a hand-off: it does not answer again in that conversation until a
person replies, except to answer "still waiting?" with the same hand-off wording **DEFAULT**. It never creates,
moves, resolves or closes a case, publishes a case update, closes a conversation, sends a WhatsApp template or
contacts anyone outside the company.

## 5. Message analysis and WhatsApp (D-149)

Every inbound message on a channel where the agent is on is analysed (capability `message_analysis`, fast routes):

| Field | Example | Used for |
|---|---|---|
| Intent | question · problem report · follow-up · complaint · thanks · spam | Inbox chip, whether to draft |
| Topic and likely case type | "Delivery · Late order" | Routing condition, *Create case* prefill |
| Urgency | low · normal · high · urgent | Inbox sort, routing condition, alerts |
| Sentiment | calm · frustrated · angry | Hand-off trigger, supervisor view |
| Related open cases | Case VH-1042 | Link suggestion in the context panel |
| Missing details | order number, address area, photo | Draft asks for them (one question at a time) |
| Needs a person | yes / no, with reason | Hand-off |
| Suggested queue | "Deliveries · North" | Routing (only through rules the company set) |

- Results are staff-only derived rows (`ai_message_analyses`), never shown or sent to the customer.
- Voice notes on WhatsApp are transcribed (`speech_to_text`) for analysis and drafting; images and documents
  are read with a vision route after D-134 masking. Stickers, reactions and location pins are noted, not
  analysed.
- **WhatsApp rules** (`docs/features/channels/README.md`): AI answers are free text and go out only inside the
  customer service window; outside it the AI drafts, and a person chooses an approved template. The first AI
  answer in a WhatsApp conversation starts with "Veryheard AI for <company> (automated):". The AI stays on the
  company's business: off-topic or general-assistant requests get a short refusal and an offer of a person, in
  line with Meta's ban on general-purpose chatbots on the WhatsApp Business Platform (15 January 2026).
- A draft waiting for approval when the window has **2 hours or less** left alerts the assignee and the
  supervisor **DEFAULT**.

## 6. Labels and words customers see

- App, web and widget: sender "Veryheard AI for <company>" with the *AI assistant* tag (D-096) and the
  company's logo with an AI badge. The first AI message in a conversation adds: "I'm an AI assistant for
  <company>. A person from their team checks what I say. Ask for a person at any time."
- WhatsApp: prefix in §5. Email (M18): the signature line "Veryheard AI for <company> · AI assistant".
- It never signs as a staff member, never uses a person's name or photo, and never says "I'll make sure" or
  promises an outcome (D-018, D-072).

## 7. Settings (company AI policy A44 and each agent in A48; D-157)

| Setting | Where | Values | Default |
|---|---|---|---|
| AI agents on | Policy | Off · On | Off |
| Highest mode allowed | Policy | Approve first only · Answer, then review allowed | Approve first only |
| Mode | Agent (override per channel and per case type) | Approve first · Answer, then review (if allowed) | Approve first |
| Channels and hours | Agent (A48 *Where it works*) | App and web · Widget · WhatsApp · Email (M18); any time · outside business hours · when nobody in the queue is online | All connected, any time |
| Confidence floor / threshold | Policy floor; agent threshold at or above it | 0.60–0.95 | 0.80 |
| *Always a person* topics | Policy list; agents add, never remove | Topics and case types; free-text topics allowed | §3 list |
| Hand-off goes to | Agent | Routing rules, or one queue | Routing rules |
| Alert emails and members | Policy | Support address + named members | Support address |
| Review target | Policy | 1–24 business hours | 4 |
| Hand-off message | Policy | On · Off (*Approve first* only) | On |
| Auto-pause threshold | Policy | 5–30 % of the last 50 reviewed answers | 15 % |
| Monthly AI credit cap | Policy, optional cap per agent | Amount or plan limit | Plan limit |
| When credits run out | Settings → *AI providers* (A59, D-179) | The company's own provider keys (when credits run out, or always first) | People only until a key is added |

The **Test panel** on every tab of A48 lets an admin ask questions as a customer and see the answer, its sources
with scores, the tools called, the checks and the decision (send, draft, ask, pass on or hand off) without
anything reaching a customer. Publishing an agent needs its tests (`ai-agents.md` §3.6).

## 8. Metrics (`docs/features/reporting/README.md`, M16 adds trends)

AI answers sent, drafts sent unchanged / edited / discarded, approvals and corrections after send, hand-offs by
reason, time to first answer (AI and human separately), review lag, knowledge gaps (hand-offs with reason "not
in knowledge" grouped by topic), customer replies of "person" after an AI answer.

## 9. Permissions

`ai.use` (agents): see drafts, analysis and traces (A49), send drafts, review AI answers. `ai.manage` (owners and
admins): the company AI policy (A44), AI agents (A46–A48) and *may answer on its own* on articles; anything that
lets an agent send on its own needs `aal2`. `knowledge.manage`: articles
and imports. BPO agents under a grant (Phase 3) review only conversations in their grant.

## 10. Out of scope (now)

Taking actions in the company's systems (orders, refunds, bookings) — that needs integrations (M18) and a new
decision; outbound marketing; answering in languages other than English (D-079, Q-009); WhatsApp templates
written or sent by the AI; voice calls to customers.
