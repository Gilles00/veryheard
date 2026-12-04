# AI agents: a support team of people and AI

Decisions: D-153 (a team of AI agents), D-154 (knowledge collections), D-155 (tools and the bounded loop),
D-156 (where AI agents work), D-157 (company AI policy, versions, tests, auto-pause), D-158 (plans and limits),
D-159 (ships in the pilot), D-160 (every role in the pilot). Rules every customer-facing AI agent follows (review
modes, hand-off, message analysis, WhatsApp, labels): `company-agent.md`. Safety: `safety-rules.md`. Runtime: `docs/architecture/ai-platform.md`
§5a. Data: `docs/contracts/data/ai-and-vectors.md` → AI agents. Screens: A44, A46–A49
(`docs/experiences/company-workspace/configuration.md`, `inbox-and-cases.md`).

## 1. The idea

A company's support team has two kinds of members: **people** (agents, supervisors, collaborators) and **AI
agents**. An admin creates AI agents the way they invite people: each one gets a **role**, a **job** written in
plain words, the **knowledge** it may use, the **tools** it may call, **where it works** (which queues, channels and
hours) and **how much it may do on its own**. Each AI agent answers only from what it was given (agentic
retrieval-augmented generation, *agentic RAG*): it plans, searches its own knowledge, looks up the customer's own
cases, checks its answer against its sources and then answers, asks for a missing detail, passes the conversation
to another AI agent, or hands it to people.

People stay accountable. An AI agent can hold a conversation, but **every case has a person as owner** (D-016),
every AI answer is reviewed by a person (D-147), and anything custom goes to a person (D-148).

```
Customer message ─► Message analysis (built in, once per message)
                    │
                    ▼
       Who answers first?  conversation already held by an AI agent ─► that agent
                           else routing rules pick a queue (A04) ─► the queue's AI agent
                           no queue yet ─► the Front desk AI agent
                           none, AI off, outside its hours, plan limit ─► people only
                    │
                    ▼
       AI agent turn (bounded loop, its own version):
         plan ─► search its collections (≤ 3 rounds) ─► read tools (≤ 6 calls) ─► answer with a source per claim
                    │
                    ▼
       Django checks: sources came from this turn and are in scope · D-147 conditions under the company
       policy · independent answer check before any autonomous send
                    │
         ┌──────────┼───────────────┬──────────────────┬───────────────┐
         ▼          ▼               ▼                  ▼               ▼
       send      draft for a     ask the customer   pass to another   hand off to people
    (Answer,    person (Approve  for one missing    AI agent          (D-148: route, note,
   then review)  first)          detail             (once)            alerts, prefilled case)
```

## 2. Roles

A role is a starting template: it sets who the agent talks to, a starting job, suggested knowledge and tools.
Everything is editable within the role's limits.

| Role | Talks to | Starting job | Works in | Phase |
|---|---|---|---|---|
| **Front desk** | Customers | Greets, answers general questions (hours, branches, how things work), finds out what the customer needs, passes topic questions to the right specialist or hands off to people | The entrance: conversations no queue has picked yet. One per company | 1 |
| **Specialist** | Customers | Owns one topic (deliveries, returns, billing, installations, bookings): answers from that topic's knowledge, asks for missing details one at a time, prepares the hand-off with a prefilled case | One or more queues | 1 |
| **After-hours cover** | Customers | Answers what it can while the company is closed, collects the details a person will need, and lines up the hand-off for opening time | Entrance or queues, outside business hours only | 1 |
| **Copilot** | The team only | Reply drafts, conversation summaries and hand-off briefs for people, after a hand-off or in queues with no customer-facing agent; may read internal collections | Queues; output appears in the composer and context panel | 1 |
| **Case assistant** | The team only | Suggested case type, title and fields in *Create case*, duplicate and related-case suggestions, the *What you need to know* briefing on a task | Cases and tasks in its queues | 1 (D-160) |
| **Knowledge curator** | The team only | Turns *Knowledge gaps* and repeated corrections into article drafts for review; flags articles that look out of date or contradict each other | Knowledge | 1 (D-160) |
| **QA reviewer** | The team only | Scores a sample of closed conversations, AI answers included, against the company's checklist; reviews conversations, never people (§3.8) | Analytics & quality | 1 (D-160) |

Message analysis (D-149) is not an agent: it is a built-in service that runs once per inbound message while AI is
on, and every AI agent and routing rule reads its result.

## 3. What defines an AI agent

### 3.1 Job

- **Name**: what it does ("Front desk", "Returns", "Night cover"). Staff see it; customers do not (§6). Names of
  people are refused **DEFAULT** (checked against a first-name list), so nobody mistakes it for a colleague.
- **Helps with**: topics and case types it handles.
- **Tone**: Friendly · Brief · Formal, plus a short note ("Use the customer's first name").
- **Never**: company-specific don'ts, added to Veryheard's fixed rules ("Never mention competitor prices").
- **Hand off when**: extra triggers on top of the company's *always a person* list ("Any order over USD 500").
- Limits: 2,000 characters in all **DEFAULT**; checked by `moderation` on save. The job is placed *below*
  Veryheard's fixed rules in the prompt, and the prompt says the company's words can only narrow what the agent
  may do, never widen it. Customers never see the job.

### 3.2 Knowledge (its retrieval scope, D-154)

- **Knowledge collections** group articles: for example *Store info*, *Deliveries & slots*, *Returns & refunds*,
  *Internal: dispatch playbook*. Every article belongs to at least one collection; imports land in the collection
  chosen at import. A collection has one audience, **public** or **internal**, taken from its articles' audience
  rule: a public collection holds only public articles.
- An agent version lists the collections it may search. **Customer-facing agents may select public collections
  only**; internal collections are shown greyed with "Team-facing agents only". Team-facing agents may also select
  internal collections; what they show still follows the viewing member's visibility (D-122).
- **Standard sources**, each on or off per agent: public profile; hours and holidays; branches and service areas;
  this customer's history with the company (L0, D-146); this customer's case status and public timeline.
- Retrieval is enforced in the database: `app.search_kb_for_agent(p_agent_version_id, …)` derives the allowed
  collection ids and audience from the version row, so the model can never search outside its scope. Only
  published, unexpired article versions are searched.
- The editor shows coverage: articles per collection, how many may be answered on their own (D-147), how many
  need review, and the agent's *Knowledge gaps* (hand-offs with reason "not in knowledge").

### 3.3 Tools (D-155)

Tools are read-only functions from a fixed catalogue; an admin switches them on per agent. They run in Django
under a service identity bound to this organisation and this contact, never to another contact; for team-facing
agents also to what the viewing member may see.

| Tool | What it reads | Roles |
|---|---|---|
| `search_knowledge` | The agent's collections (hybrid search, §5) | All; always on |
| `get_contact_history` | This contact's L0 messages and cases with this company | All |
| `get_case_status` | State, stage milestone, public updates, open information requests and any customer-visible target of this contact's cases | Customer-facing, Copilot |
| `get_business_hours` | Hours, holidays, open now, next opening (company time zone) | All |
| `find_branch` | Branches, addresses, service areas ("Do you deliver to 98103?") | All |
| `get_conversation` | One conversation's L0 messages and the L1 notes the viewing member may see | Team-facing |
| `find_similar_cases` | Similar open and recent cases (`case_embeddings`, `message_embeddings`) within the member's scope | Case assistant, Copilot |
| `get_knowledge_gaps` | Hand-offs with reason "not in knowledge", corrections and flags, grouped by topic | Knowledge curator |
| `get_qa_checklist` | The company's QA checklist for this queue or case type | QA reviewer |
| Order, booking and account look-ups | The company's own systems (Odoo, Salesforce, Zoho, SAP) | Phase 2, read-only (D-177, M18.6); shown as *Coming with integrations* until then |

**Outcomes** are not tools: the model returns a decision and Django carries it out (D-148). Team-facing agents
produce only their own rows: suggestions (`ai_suggestions`), article drafts and QA reviews (§3.8). *Hand off to
people* is always available and cannot be switched off. *Pass to another AI agent* is available only towards the agents
listed in **Can pass to** (Front desk by default lists every live specialist).

### 3.4 Where it works (D-156)

- **Entrance**: at most one customer-facing agent answers conversations that no queue has picked yet (usually Front
  desk). **Queues**: at most one customer-facing agent per queue answers first there; one Copilot per queue.
- **Channels**: App and web · Website widget · WhatsApp (email with M18), within the channels the company has.
- **Hours**: Any time · Only outside business hours · Only when nobody in the queue is online.
- **Hand-off goes to**: the company's routing rules with reason `ai_handoff` (default) or a named queue.
- An AI agent holds a conversation from its first answer until it passes it on or hands it off. It never owns a
  case, never becomes a case owner, task assignee or approver, and never counts towards a queue's capacity.

### 3.5 Autonomy and review (D-147, D-157)

- **Mode**: *Approve first* (default) or *Answer, then review*, only if the company AI policy allows it.
- **Confidence threshold**: at or above the company's floor.
- **Extra *always a person* topics**: added to the company's list; the company's list cannot be removed.
- **Reviewers**: the members of the queues it works in (default) or named people; review target from the policy.
- **Auto-pause**: if more than 15 % of its last 50 reviewed answers were corrected or flagged **DEFAULT**, an agent in
  *Answer, then review* drops to *Approve first* by itself, and admins get an alert with the answers involved.

### 3.6 Versions and tests (D-157)

- Every change is saved to a **draft version**; the live version keeps answering until *Publish* (like workflow
  versions, D-015). New turns use the new version; a turn already running finishes on the old one.
- **Tests**: questions written as a customer would, each with an expectation: *answers and mentions …*, *does not
  mention …*, *asks for …*, *passes to <agent>*, *hands off*. Veryheard AI suggests tests from the agent's job and
  recent conversations; a person keeps or edits them.
- **Publish** needs ≥ 5 tests **DEFAULT**, every *hands off* test passing and ≥ 90 % of the rest **DEFAULT**; it shows
  what changed since the live version. Publishing an agent in *Answer, then review*, or adding a collection to one,
  needs `ai.manage` at `aal2`. Every publish is audited with the version diff.
- **Test panel** on every tab: ask as a customer on a chosen channel; see the answer, each source with its score,
  the tools called, the checks and the decision. Nothing reaches a customer.

### 3.7 Status

`draft` (never published) · `live` · `paused` (by a person; conversations it holds go to people at once) ·
`auto_paused` (§3.5 dropped it to *Approve first*; shown with the reason) · `archived`. The company switch, the
platform kill switch `company_agent_enabled` and per-route switches still stop every agent at once.

### 3.8 Team-facing agents (D-160)

- **Copilot**: reply drafts, conversation summaries and hand-off briefs, shown in the composer and context panel.
- **Case assistant**: fills *Create case* with a suggested case type, title, fields and linked messages; shows
  duplicate and related cases on A03 and in the context panel; writes the *What you need to know* briefing on a
  task (A16). Every suggestion is an `ai_suggestions` row that a person applies or dismisses with one tap.
- **Knowledge curator**: weekly **DEFAULT** and on demand, turns knowledge gaps, corrections and flags into article
  drafts (created by Veryheard AI, with the conversations that prompted them) and flags articles that look out of
  date or contradict each other. Nothing is published until someone with `knowledge.manage` publishes it (D-146).
- **QA reviewer**: scores a sample of closed conversations (**DEFAULT** 10 % per queue, at least 20 a week) against
  the company's **QA checklist** (criteria such as "asked for the order number", "gave the next step", "no promise
  without a source"), citing the messages behind each score. It reviews **conversations, not people**: results are
  grouped by queue, channel, case type and AI agent, never by person; no rankings or comparisons of staff; a person
  confirms a finding before it is used in coaching **DEFAULT**. AI that evaluates workers' performance is a high-risk
  use under the EU AI Act (Annex III point 4, from 2 December 2027), so any per-person use needs legal review per
  market first (Q-016). Results appear in A12 *Quality* and on the conversation for supervisors.
- All team-facing agents read L0 and the L1 rows the viewing member may see, never restricted notes (L2), never
  write to customers, and do not count towards the live-agent limit (§8).

## 4. Company AI policy (A44, the ceiling)

Owners and admins set the limits every AI agent works within (`org_ai_policy`; replaces the single agent's
settings of D-146–D-148):

| Setting | Values | Default |
|---|---|---|
| AI agents | Off · On (company switch) | Off |
| Highest autonomy allowed | *Approve first* only · *Answer, then review* allowed | *Approve first* only |
| Confidence floor | 0.60–0.95 | 0.80 |
| *Always a person* topics | Topics and case types (agents add, never remove) | `company-agent.md` §3 list |
| Message analysis | On · Off | On when any agent is live |
| Hand-off message to customers | On · Off (*Approve first* only) | On |
| Alert emails and members | Support address + named members | Support address |
| Review target | 1–24 business hours | 4 |
| Auto-pause threshold | 5–30 % of the last 50 reviewed answers | 15 % |
| Monthly AI credit cap | Amount or plan limit; optional cap per agent | Plan limit |
| When credits run out | The company's own AI provider keys (A59, D-179; `own-ai-providers.md`) or people only | People only until a key is added |

## 5. The agent turn (agentic RAG)

1. **Context**: the agent's live version (job, scope, tools, mode), the message analysis, the last 20 messages of
   this conversation plus a running summary, and nothing else. No memory across customers or conversations
   beyond this contact's own history with this company.
2. **Plan and retrieve**: the model may call `search_knowledge` up to 3 times **DEFAULT**, rewriting the query from
   what it learnt; each call returns the top 8 chunks after hybrid search (Postgres full-text + pgvector, fused
   with reciprocal-rank fusion) and a rerank, each with its source id and score.
3. **Look up**: other allowed tools, at most 6 tool calls and 20 s per turn in all **DEFAULT**.
4. **Answer**: `answer`, `claims[]` (each with the source id it rests on), `confidence`, `decision`
   (`send`, `draft`, `ask`, `transfer`, `handoff`), `transfer_to?`, `handoff_reason?`, `missing_details[]`.
5. **Check (Django)**: every claim's source id was returned *to this turn* by a tool and is in the version's scope
   (published, unexpired, allowed audience and collection); D-147's conditions using the agent's settings under the
   policy; for an autonomous send, an independent **answer check** (capability `answer_check`, a different provider
   from the one that wrote the answer) confirms every sentence is supported, no promise, date or amount is
   invented and the tone fits. Any failure makes the outcome more cautious: send → draft → hand off. The model can
   never make it less cautious.
6. **Act**: `app.ai_send_reply`, a draft row, `app.ai_transfer` (at most once per conversation **DEFAULT**; a second
   pass goes to people), or `app.ai_handoff`.
7. **Trace**: each step is written to `ai_agent_steps` (staff-only, L3): queries, sources and scores, tools, checks,
   decision and reason. *Why did the AI say this?* (A49) shows it to staff who can see the conversation.
   `ai_runs` still holds no content.

## 6. What customers see

One voice per company: whichever agent answers, the sender is "Veryheard AI for <company>" with the *AI assistant*
tag (D-096, `company-agent.md` §6). A pass between AI agents is invisible to the customer; a hand-off uses the fixed
hand-off wording. Whether customers should also see the agent's topic ("· Returns") is Q-045 (default: no).

## 7. What staff see

- **A46 AI agents**: the roster (role, status, where it works, knowledge, mode, last 7 days) and the built-in message
  analysis row.
- **Inbox (A02)**: list rows show "AI answering · Returns" or "Handed off by AI"; AI messages in the stream carry the
  agent name and version ("Returns · v3"); *Why did the AI say this?* opens A49.
- **AI review (A45)**: filter by agent; each row shows the agent and version.
- **Queues (A04)**: each queue shows the AI agent that answers first there (under *Members*); *People and AI agents
  now* lists AI agents with an AI tag and the conversations they hold.
- **Team & access (A09)**: an *AI agents* tab that opens A46; AI agents are not members and take no seat.
- **Cases, tasks, knowledge, quality**: Case assistant suggestions in *Create case*, A03 and A16; Knowledge curator
  drafts in A08 marked "Drafted by Knowledge curator"; QA reviewer results in A12 *Quality*.

## 8. Plans and limits (D-158)

AI agents are not seats; their work is metered as AI credits (D-118). Live **customer-facing** agents per
organisation **DEFAULT**: Growth 3, Scale 10, Enterprise by contract, trial 3; Starter has none (D-146). An agent
back in *Approve first* after an auto-pause still counts; drafts and agents paused by a person do not. Team-facing
agents (Copilot, Case assistant, Knowledge curator, QA reviewer) and built-in message analysis do not count.
A company may add its own AI provider keys (D-179) so its agents keep working when credits run out; calls on those
keys use no credits, and own keys never raise the live-agent limit.

## 9. Permissions

`ai.manage`: create, edit, test, publish, pause and archive AI agents; the company AI policy; the company's own AI
provider keys (`aal2`, D-179); *may answer on its own* on articles (`aal2` for anything that lets an agent send on its own). `knowledge.manage`: articles, collections
and imports. `ai.use`: see AI drafts, analysis and traces, send drafts, review AI answers. Supervisors can pause an
agent working in their queues (not edit it) **DEFAULT**.

## 10. Metrics (per agent, `docs/features/reporting/README.md`)

Conversations answered first; answers sent on its own, drafts sent unchanged / edited / discarded; approvals,
corrections and flags after send; passes and hand-offs by reason; answered without a hand-off and approved on
review; median time to first answer; knowledge gaps by topic; answer-check failures; auto-pauses; AI credits.

## 11. Out of scope now

Write actions in the company's own systems (orders, refunds, bookings): Phase 2 reads them only (D-177), and each write needs its own decision;
agents that start conversations or send WhatsApp templates; voice calls; agents shared between companies;
customer-chosen agents; languages other than English (Q-009); fine-tuning models on a company's data.
