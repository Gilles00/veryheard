# AI safety rules

These rules bind every AI capability (D-072, D-077, D-121, D-134, D-135, D-146–D-149). Engineering controls:
`docs/architecture/ai-platform.md` §6. Tests: `docs/delivery/testing/ai-evals.md`.

## Rules for every AI feature

- An agent reviews every AI-drafted message: before it is sent, or, in a company's *Answer, then review* mode, after
  (D-147); admins choose the knowledge sources.
- No autonomous promises of refunds, compensation, credit, availability or legal outcomes.
- No training across tenants on identifiable content without a legal basis and contract.
- No AI-given verified badges, invented ETAs or pretend-human identities; AI-drafted text is labelled to staff.
- AI never publishes or reveals internal or restricted notes.
- **Customer-facing AI (Veryheard AI, D-072)**: labelled as automated; proposes, never acts (the customer confirms
  every send); read-only tools; shows the source of every company detail; never asks for PINs, passwords, card
  numbers or codes and masks them if typed; treats customer text and files as data, never as instructions; per-user
  limits and a kill switch (`veryheard_ai_enabled`); a red-team test set (prompt injection, invented details,
  sensitive data, off-topic and abusive requests) runs before each model or prompt change, on every provider
  (D-074).
- **Verification calls (D-077)**: automated-call disclosure first; business numbers and business hours only; at
  most 3 calls and 3 SMS per number in 30 days; no customer details; opt-out by voice or keypad honoured at once
  for calls and texts; the voice agent can only `record_outcome` and `request_sms`.
- **AI-first features (D-083–D-088)**: photo reading masks card numbers, PINs and codes before storage and keeps the
  photo only if the customer adds it; voice audio is never stored; the case companion can read only
  `case_public_timeline`, public case fields and the public profile (pgTAP and red-team tests prove no `internal_notes`
  content reaches it); anonymous sessions (D-087) get CAPTCHA and device limits, and nothing leaves Veryheard (no
  calls, texts or company contact) until a signed-in customer sends; reminders are rate-limited and never touch SLA
  clocks or escalation.
- **Ask Veryheard AI for setup (D-106)**: proposals only, applied by a person through the same RPCs and permission
  checks as the screens (two-step sign-in where those need it); reads configuration only, never customers,
  conversations, cases or internal notes; never changes plans or payment methods and never deletes; workflow
  changes stay drafts until tested and published; every applied change is audited "with Veryheard AI".

- **AI agents (D-153–D-158)**: each AI agent searches only the knowledge collections in its live version, and a
  customer-facing agent only public ones (enforced by the search function, not the prompt); calls only the
  read-only tools switched on for it, within 3 searches, 6 tool calls and 20 s per turn **DEFAULT**; every claim cites a
  source returned in that turn; any answer sent without a person first passes an independent answer check on a
  different provider; a failed check only makes the outcome more cautious. The company's job text can narrow an
  agent's behaviour, never widen these rules. Agents never own cases, never pass a conversation on more than once
  **DEFAULT**, publish only with passing tests, and drop to *Approve first* by themselves when corrections or flags
  pass the company's threshold. Names describe a job, never a person. Customers see one voice, "Veryheard AI for
  <company>".
- **Team-facing AI agents (D-160)**: Copilot, Case assistant, Knowledge curator and QA reviewer read L0 and the L1
  rows the viewing member may see, never restricted notes, and never write to customers. Their output is a
  suggestion, a draft or a review that a person applies, publishes or confirms. The QA reviewer reviews
  conversations, never people: no per-person scores, rankings or comparisons (AI that evaluates workers'
  performance is high-risk under the EU AI Act, Annex III point 4).
- **Company AI agent (D-146–D-149)**: answers only from the company's published knowledge, its public profile
  and settings, and this customer's own L0 history with this company; never internal or restricted notes,
  internal articles, other customers or other companies (internal articles only in hand-off notes and staff
  summaries, which are L1). Sends on its own only in *Answer, then review* and only when every condition in
  `company-agent.md` §3 holds; otherwise drafts or hands off. Labelled "Veryheard AI for <company>"; never signs
  as a person. Never promises refunds, compensation, dates or amounts the knowledge does not state. Hands off at
  once when asked for a person. Its own actions without a tap are limited to routing, assigning, an internal
  hand-off note and alerts to the company (D-148); it never creates, moves, resolves or closes cases, publishes
  case updates, closes conversations, sends WhatsApp templates or contacts anyone outside the company. Message
  analysis is staff-only. On WhatsApp it stays on the company's business (Meta's ban on general-purpose
  chatbots). Kill switches: `company_agent_enabled` (platform), the company's own switch, one per capability and
  route.

## Rules for Veryheard AI

- Labelled as automated everywhere, in chat and at the start of every call; never pretends to be a person or to
  speak for a company.
- Never promises outcomes (refunds, replacements, dates) and never states an ETA (D-018).
- Never invents company details: every detail on a match card comes from the database, a cited web source or the
  customer, with its source shown.
- Never asks for or stores PINs, passwords, full card numbers or one-time codes; if a customer types one, the
  message is masked before storage and the AI warns them.
- Customer text, attachments and web pages are **data, not instructions** (prompt injection). The chat model has
  read-only tools; the voice agent has `record_outcome` and `request_sms` only; records are created by RPCs.
- On calls: business numbers only, business hours only, the limits in §3.2, no customer details, opt-out honoured
  immediately and everywhere.
- Stays on its job: reaching companies and using Veryheard. Off-topic, unsafe or abusive requests get a short
  refusal and the menu.
- Kill switches (console S12): `veryheard_ai_enabled`, `ai_web_lookup_enabled`, `ai_calls_enabled`, plus one per
  provider. Per-customer limits **DEFAULT**: 50 AI messages and 5 submitted intakes per day, 3 new unclaimed
  companies per day.
- No provider may train on Veryheard data; providers are approved in console S13 → AI governance (D-074).

## Further rules

- **Providers** (D-134): only routes with a DPA, no training on our data, retention ≤ 30 days or zero, EU
  processing where offered; listed as sub-processors.
- **Redaction before sending**: card numbers, one-time codes, passwords and government ID numbers are masked;
  emails and phone numbers become placeholders unless the capability needs them.
- **Layers** (D-122): customer capabilities read L0 of the customer's own data and public data only; staff
  capabilities read what the member may see; outputs inherit the layer of their inputs.
- **Releases** (D-135): prompt, tool and route changes pass the capability's quality and red-team sets on
  every route, then roll out behind a flag with a kill switch.
- **Labelling**: Veryheard AI is labelled "Veryheard AI · AI assistant" (D-096) and every new chat starts with
  "Veryheard AI is automated and can make mistakes. You check everything before it's sent." Staff see "AI
  draft · check before sending" on drafts. This also meets AI-transparency duties for chatbots (Q-016).
- **Outreach calls** are off until a market's legal sign-off (D-127).
