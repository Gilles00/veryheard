# Workspace: configuration screens

Rules: `docs/features/workflows-and-routing/README.md`, `docs/features/service-levels/README.md`,
`docs/features/identity-and-membership/README.md`, `docs/features/channels/README.md`,
`docs/features/companies-and-claims/README.md`.

## A04 Queues & Assignment `/o/[org]/queues` (M3 queues, M10 rules)

Queues (name, branch, team, members, default, **AI answers first**: the customer-facing AI agent assigned to the
queue, D-156), routing rules in order (match → queue → strategy), agent capacity
and availability (*People and AI agents now* also lists AI agents with an AI tag and the conversations they hold;
they have no capacity limit and never take cases), unassigned view, routing audit ("why did this go here?"). Override with reason. **New queue** (dialog: name,
branch, members, how work is shared, most open per person, default case types); **Add rule** (dialog: conditions,
then queue, notify if nobody takes it, position, a 30-day match preview); **Why did this go here?** (drawer: every
routing step for one case, then assign with a reason kept in the case history).

## A05 Workflows `/o/[org]/workflows` (M4)

Templates per case type; version list; draft editor: stages (name, standard milestone customers see from Veryheard's list (D-104), maps-to state, required fields,
task checklist, approval), allowed next stages; validation (every stage reachable, at least one stage mapping to
`resolved`); test on sandbox cases; publish; republish an older version as new. Existing cases stay on their
version (D-015). **Versions**: v1 is the first publish; editing starts a draft of the next number. **Test on a
sandbox case** opens a run with a fake case: move it stage by stage, fill required fields, see the tasks created,
what the customer would see and the checks. **Publish version N** confirms first: the changes since the live
version, that no new customer words were added, the sandbox result, and how many open cases stay on the old one.

## A06 SLAs & Escalations `/o/[org]/sla` (M5)

Business calendars (windows, holidays, timezone); SLA policies (match, three targets, at-risk %, pause rule,
customer-promise switch); escalation matrix per trigger (levels, offsets, targets, actions) with warnings for
contradictions (a level earlier than the one before, a target nobody holds); live countdown list. **New policy**
(drawer: name, case types, three targets, business hours, at-risk point, pause rule, and the customer-promise
switch, off by default, D-018).

## A07 Customers `/o/[org]/customers` (M3, M10)

Contacts with search, tags, linked account indicator, shared fields, consent record, cases and conversations;
merge duplicates with review; restrict a customer; export (`contacts.export`, `aal2`).

## A08 Knowledge & Macros `/o/[org]/knowledge` (articles and imports M11, D-150; knowledge-linked macros M17)

Drafts written by the Knowledge curator are marked "Drafted by Knowledge curator" with the conversations that
prompted them, and articles it flags show "May be out of date" (D-160). **Collections** tab (D-154): name, audience, articles, which AI agents use it; every article sits in at least one
collection. Articles (audience public / internal / BPO, collections, languages, versions, review and publish, expiry), macros (canned
replies with variables), links to case types; sources for AI suggestions. Each public article has **AI use**:
*Draft only* (default) or *Veryheard AI may answer from this on its own* (`ai.manage`, two-step sign-in, D-147).
**Import** (drawer): a page on the company's verified domain or a file (PDF, DOCX, TXT); Veryheard AI turns it
into article drafts that someone with `knowledge.manage` reviews and publishes; nothing imported is used before
it is published, and weekly re-checks only create new draft versions **DEFAULT**. *Ask AI* (D-107) can also
propose articles from what the owner describes. **New macro** (drawer: name, text with
variables, times, dates and amounts always typed by the agent, case types, who can use it, a customer preview).

## A44 AI policy `/o/[org]/settings/ai-policy` (M11, D-157; was *AI agent settings*)

The ceiling every AI agent works within (`docs/features/veryheard-ai/ai-agents.md` §4): AI on or off; highest
mode allowed (*Approve first* only, or *Answer, then review* allowed, which asks for two-step sign-in and shows
what it would unlock); confidence floor; the company's *always a person* topics and case types; message analysis;
hand-off message; alert emails and members; review target; auto-pause threshold; monthly AI credit cap with an
optional cap per agent, and under it *When credits run out*: "Your providers: OpenAI, Anthropic" or "People only"
with *Add your own AI provider* (opens A59, D-179); live agents used of the plan's limit. Every change is audited.

## A59 AI providers `/o/[org]/settings/ai-providers` (M11, D-179; Settings → *AI providers*)

The company's own AI provider keys (`docs/features/veryheard-ai/own-ai-providers.md`). Visible to members with
`ai.manage`; every change asks for two-step sign-in and is audited (never with the key).

- **Intro**: "Veryheard AI runs on Veryheard's providers and your plan's AI credits. Add keys from your own AI
  accounts so your AI agents keep working when credits run out. Your provider bills you for what runs on your keys."
- **This month**: AI credits used ("82 % of your AI credits used · resets 1 Dec") with *View usage* (A14); while the
  company's keys are in use: "Credits used up · your AI now runs on your OpenAI key".
- **When to use your providers**: *When Veryheard AI credits run out* (default) or *Always first*, with *Use
  Veryheard AI credits if your providers fail* (on); *Monthly limit for your providers* (optional; "Estimated.
  Your provider's invoice is what you pay").
- **Your providers** (up to 3, in order; drag to reorder): provider, name, key "••••3f9a", status (*Connected*, *Not
  checked yet*, *Not accepted*, *Can't use some models*, *Out of quota*, *Off*), last used. Row menu: *Check now*,
  *Replace key*, *Turn off* / *Turn on*, *Open usage at <provider>*, *Remove* (confirm: "Remove your OpenAI key?
  Veryheard deletes it at once. Work it was doing moves to Veryheard AI credits or to your team."). There is no
  *Show key*: a saved key is never shown again.
- **Add provider** (dialog): provider cards (Anthropic, OpenAI, Google Gemini; Mistral *Coming soon*), API key
  (hidden field for pasting), name (optional), *Where do I find my key?* (the provider's key page), a required tick
  "<Company> has its own agreement with <provider> for the data sent to it, and is responsible for that agreement",
  *Add and check*. States: checking ("Checking your key with OpenAI. No customer data is sent."), connected, not
  accepted (inline error; nothing saved), can't use some models (saved; names the tasks that stay on Veryheard),
  provider not reachable (saved; checked again within the hour).
- **What each task uses**: AI agents answering customers, answer check, message analysis, Copilot and Case
  assistant, Knowledge curator, QA reviewer, *Ask AI*, each with *Now* and *When credits run out* (Veryheard AI
  credits · Your <provider> key and the model · Drafts for a person · Your team only). Note: "Search indexing and
  safety checks always run on Veryheard."
- **Warnings**: one provider only ("With one provider, your AI agents can't send answers on their own when credits
  run out, and stop if <provider> is down. Add a second provider."); a key not accepted or out of quota (banner with
  *Replace key*).
- **Empty state**: "No providers yet. When your AI credits run out, your AI agents stop and conversations go to your
  team." and *Add provider*.
- Figma: page 20 row 11, `475:24086` (default), `477:22403` / `477:23368` / `477:23672` (*Add provider*: ready,
  checking, not accepted), `477:24315` (credits used up, one working provider), `477:24728` (empty). The row menu
  and its *Remove* confirmation are not drawn yet.

## A46 AI agents `/o/[org]/ai-agents` (M11, D-153; sidebar → Manage → *AI agents*)

The company's AI team. Header: "4 AI agents · 3 of 3 live on Growth", *AI policy* (A44) and **New AI agent**; while
the company's own keys are in use, a chip "Using your OpenAI key · credits used up" (opens A59, D-179).
Table: agent (name and role), status (Live, Draft, Paused, Paused by quality), where it works (entrance or queues,
channels, hours), knowledge (collections and article count), mode, last 7 days (conversations, sent on its own,
hand-offs, corrected or flagged %). A built-in row for *Message analysis* with its switch. Row actions: open,
pause, duplicate, archive. Empty state: three role cards and "Start with a Front desk". A note restates the rules
(AI agents never own cases; every answer is reviewed by a person; customers see "Veryheard AI for <company>").

## A47 New AI agent (dialog, M11)

Pick a role, grouped as *Talks to customers* (Front desk, Specialist, After-hours cover) and *Works with your team*
(Copilot, Case assistant, Knowledge curator, QA reviewer; D-160), name it
(job words), and either start from the role template or **Describe it** in plain words so Veryheard AI drafts the
job, suggests collections, tools, a queue and 5 tests to review (D-106 pattern: nothing is saved until *Create
draft*). A Front desk can be created only if the entrance has none.

## A48 AI agent `/o/[org]/ai-agents/[id]` (M11)

Header: name, role, status, "Live v2 · Draft v3", *Pause*, **Publish v3** (disabled with the reason until tests
pass). A *Test panel* docks on the right on every tab (ask as a customer on a channel; answer, sources with scores,
tools, checks, decision; nothing sent). Tabs:

- **Job**: helps with, tone and note, never, hand off when (2,000 characters), checked on save.
- **Knowledge**: collections with audience and article counts (internal ones greyed for customer-facing agents),
  standard sources with switches, coverage (may answer on its own, needs review), the agent's knowledge gaps.
- **Tools**: the D-155 catalogue with switches and what each reads; *Hand off to people* always on; *Can pass to*
  (other agents); integrations shown as *Coming with integrations*.
- **Where it works**: entrance or queues (one customer-facing agent per queue), channels, hours, where hand-offs go.
- **Review & autonomy**: mode within the policy (switching to *Answer, then review* asks for two-step sign-in),
  confidence threshold, extra *always a person* topics, reviewers, auto-pause status.
- **Tests**: the test list with expectations, Veryheard AI's suggested tests to keep, *Run tests*, last run per
  version; publishing needs the rules of D-157.
- **Performance**: the metrics of `ai-agents.md` §10 and a version history with diffs and who published.

## A09 Team & Access `/o/[org]/team` (M1, M10)

Members (name, role, scopes, seat type, status, last active, two-step status), member detail with *Reset two-step sign-in* (`sign-in-and-security.md`, D-165), invitations, an *AI agents* tab that
opens A46 (AI agents are not members and take no seat, D-158), roles (system and custom,
permission checklist from docs/features/identity-and-membership/README.md), teams, branches, access review (export of who can do what).
Role and scope changes need `aal2` and are audited.

## A10 BPO Partners `/o/[org]/partners` (Phase 3)

Approved providers, grants (scope, actions, dates, allocated agents), activity, quality reports, revoke now.
Figma: page 26, row 1 (A15 tab, list, new grant, grant detail, revoke).
Spec in `docs/experiences/bpo/README.md`.

## A11 Channels `/o/[org]/channels` (M2 links, M11, M18)

Veryheard link and QR sources, website widget (snippet, allowed domains, greeting, hours behaviour), WhatsApp
(connect through Meta, number, templates, health), email (Phase 2), outgoing webhooks and API keys (Phase 2).
Secrets are never shown; status and last error only.

## A13 Public Profile `/o/[org]/profile` (M2, M13)

Edit what customers see (preview as C23); request verification (phone check, website by DNS check or work email, premises video, optional supporting
document; no registration number, D-101);
verification status and expiry. Changes to the name, address, phone or website trigger re-verification; companies cannot set "verified".

- Addresses are picked with Google Places autocomplete or typed (D-119); the map preview uses the stored
  `place_id`.

## A15 Settings `/o/[org]/settings/[tab]` (built tab by tab with the module that needs it)

Drawn in Figma: every tab; BPO delegation (Phase 3) is on page 26 (`503:1262`); *SLAs & escalation*, *Channels & API* and *Billing &
plan* open their own pages (A06, A11, A14).

| Tab | Fields | Rule |
|---|---|---|
| General & legal | Legal and display name, country, timezone, currency, contacts, case-number prefix | Identity changes → re-verification |
| Branches & areas | Branches, service areas | Scopes members by branch |
| Support operations | Hours (calendar), languages, case types, priorities, custom fields, default queue | Validated before saving; change log |
| Workflows & approvals | Defaults for new templates, approval rules | Versioned |
| SLAs & escalation | Defaults (docs/features/service-levels/README.md) | No contradictory chains |
| Inbox & communication | Welcome message, after-hours reply, signatures, owner name shown to customers, edit window | No internal-note leakage |
| Channels & API | Links to A11 | Secrets hidden |
| Team & security | Two-step sign-in (who must use it beyond owner, admin and finance; allowed methods; passkeys only for admins), session length, SSO (Enterprise). Detail: `sign-in-and-security.md` (D-164, D-166). The Figma frame `217:7613` predates D-164 and needs these fields | `aal2` |
| AI policy (M11; was *AI & automation*, then *AI agent*) | Opens A44; the agents themselves are in A46 | Allowing *Answer, then review* needs `aal2` |
| AI providers (M11, D-179) | Opens A59: the company's own AI provider keys and when they are used | `ai.manage` at `aal2`; a saved key is never shown again |
| Notifications | Agent alerts, supervisor digests, customer milestone messages | Respect opt-ins |
| Privacy & data | Retention within platform limits, data requests from customers, legal holds, exports | `aal2` |
| Branding | Logo, cover (no accent colours, D-063) | Verified badge controlled by Veryheard |
| BPO delegation (Phase 3) | Defaults for grants, emergency revoke | Grants checked on every request |
| Billing & plan | Links to A14 | Finance / owner |
| Audit & compliance | Audit log (including Veryheard support access), exports history | Read-only |
