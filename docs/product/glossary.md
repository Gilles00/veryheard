# Glossary

- **Organisation**: a tenant. Kind `company` or `bpo`. Has members, settings, data. Distinct from its branches.
- **Business profile**: the public face of a company (name, logo, handle, hours, verification status).
- **Handle**: the company's unique short name in links: `veryheard.com/c/<handle>`.
- **Membership**: a person's place in an organisation, with a role and optional scopes (branches, teams, queues).
- **Role / permission**: a role is a named set of permissions from a fixed catalogue (`docs/architecture/security-architecture.md` §4).
- **Branch / team / queue**: physical location / group of people / list of work routed to people.
- **Contact**: a company's record of one customer (CRM-lite). May be linked to a Veryheard account or not
  (WhatsApp or email only).
- **Conversation**: the persistent messaging relationship between one customer and one company on one channel.
- **Message**: a customer-visible message in a conversation. **Internal note**: staff-only text on a
  conversation or case. **Restricted note**: an internal note limited to named people.
- **Case**: a structured request to resolve something. Has a case number (`FWM-1042`), one owner, a state, a
  workflow stage, SLA timers and a public timeline.
- **State**: one of the fixed system states (`docs/features/cases/README.md` §2). **Stage**: a company-defined step mapped
  onto a state. **Workflow version**: the published, immutable set of stages a case follows.
- **Task**: a piece of work on a case assigned to a person or team; many per case.
- **Public update**: a progress note published to the customer on a case.
- **SLA policy / timer**: targets for first response, next update and resolution / their running clocks.
- **Business calendar**: working hours, holidays and timezone used to count SLA time.
- **ETA**: an estimated resolution time shown to the customer only when grounded (D-018).
- **Escalation**: an automatic alert to a higher tier when a timer is at risk or breached, or on certain events.
- **Resolved / customer-confirmed / closed**: the company says it is fixed / the customer agrees / the case is
  finished. Tracked separately.
- **Reopen window**: how long after closing a customer may reopen a case.
- **Delegation grant**: a client company's time-bound permission for a BPO to work defined queues and actions.
- **Verification**: Veryheard's review of a company's identity; produces the verified badge and its scope.
- **Veryheard AI**: the assistant on Home (the customer app's front door, D-081) that finds the company, gathers details and drafts the case for the
  customer to confirm (D-068, D-072).
- **Company AI agent** (Veryheard AI for <company>): Veryheard AI answering a company's customers from the company's
  knowledge and the customer's history with that company (D-146). **Approve first** / **Answer, then review**: the
  company's choice of whether an agent checks an AI answer before or after the customer gets it (D-147). **Hand-off**:
  the AI passing a conversation to a person, with an internal note and alerts (D-148). **AI review**: the inbox folder
  of AI answers and drafts waiting for an agent (A45). **Company knowledge**: the articles, profile and settings the
  AI answers from (A08).
- **Unclaimed company**: an organisation created from a customer's case, with no members, private, until the
  business claims it (D-069); other customers can find it in search once its number is confirmed (D-078). **Verification call**: Veryheard AI's automated call that confirms the number and
  invites the business to claim (D-077). **Case link**: the SMS or email that invites it to claim (D-070). **Claim**: the process
  by which a business takes over its profile with a code to its confirmed number or work email and the cases waiting for it (D-071).
- **Pin / block / report**: customer actions on a company: keep at the top / stop contact / flag abuse.
- **Break-glass access**: time-limited, approved, audited content access by platform staff.
- **Work mode**: the staff side of the Veryheard app (chats, cases, tasks), switched to from the avatar (D-102).
- **Seat / entitlement**: a paid place for a member / what a plan allows.
- **AI agent**: an AI member of a company's support team (D-153) with a role (Front desk, Specialist, After-hours
  cover, Copilot, Case assistant, Knowledge curator, QA reviewer), a job, knowledge collections, tools, a place of work (entrance or queues, channels, hours) and a
  mode. It can hold a conversation but never owns a case. Customers see every customer-facing agent as
  "Veryheard AI for <company>".
- **Knowledge collection**: a named, public or internal group of knowledge articles; an AI agent searches only the
  collections in its live version (D-154).
- **Company AI policy**: the company-wide ceiling for every AI agent: highest mode, confidence floor, *always a
  person* list, alerts, review target, auto-pause and credit cap (D-157).
- **Agent version**: a draft or published, immutable set of an AI agent's settings; published only after its tests
  pass (D-157).
- **Pass (AI)**: one AI agent giving a conversation to another, at most once per conversation (D-156).
- **QA checklist**: a company's criteria for a good conversation; the QA reviewer scores sampled conversations
  against it, never people (D-160).
- **Own AI provider (bring your own key)**: an API key from a company's own account with an AI provider (Anthropic,
  OpenAI, Google Gemini), added in Settings → *AI providers* (A59) so the company's AI keeps working when its
  Veryheard AI credits run out, or runs on it first; billed by the provider to the company (D-179).
- **Agentic RAG**: retrieval-augmented generation where the AI plans its own searches and look-ups in a bounded loop
  and must cite a retrieved source for every claim (D-155).

## Technical terms

- **Command**: a SQL function in schema `app` that performs one business write in one transaction (also
  called RPC). Clients never call commands directly; the Django API does (D-113).
- **Endpoint**: a `/v1` HTTP operation in the OpenAPI contract (`docs/contracts/http/`).
- **Layer**: the visibility class of a piece of data: L0 public, L1 internal, L2 restricted, L3 derived,
  L4 system (D-122).
- **Derived data**: anything computed from other data (summaries, embeddings, previews, translations,
  search rows); it inherits the most restrictive layer of its sources.
- **Capability / route**: an AI task (for example `intake_chat`) / one provider + model that can serve it;
  every capability has at least two routes (D-121).
- **Market**: a country (or group) with its own currency, tax, telephony, legal and category settings (D-117).
- **Work mode**: the staff side of the Veryheard app (D-102).
- **Turnstile**: Cloudflare's privacy-preserving bot check used instead of a CAPTCHA (D-120).
- **Idempotency key**: a client-generated UUID that makes a create safe to retry (D-020, D-115).
