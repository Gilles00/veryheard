# AI platform

Several AI providers, automatic fallback, no single dependency (D-074, D-121). Every model call in
Veryheard goes through one gateway in Django: `apps/api/veryheard/ai/`. Product rules for Veryheard AI are in
`docs/features/veryheard-ai/`; safety rules in `docs/features/veryheard-ai/safety-rules.md`.

## 1. Capabilities and routes

A **capability** is a task with its own prompt, tools, output schema, budget and eval suite. A **route** is
one provider + model + settings. Each enabled capability has an ordered list of **at least two** qualified routes from
different providers, subject to D-179 (company keys) and D-184 (embedding index). Q-037 sets the final models.
The [AI pilot contracts](../contracts/ai/README.md) define candidates, schemas and eval inputs.

| Capability | Used by | Input → output | Notes |
|---|---|---|---|
| `intake_chat` | Veryheard AI (customer) | conversation + draft → reply, cards, draft updates | Streaming; read-only tools |
| `case_companion` | Case summary line, *Ask about this case* | public timeline → summary / answer | Reads L0 only (D-085) |
| `photo_read` | Scan a receipt or signboard | image → fields with sources | Vision routes; masks card numbers and codes |
| `speech_to_text` | Mic in the Dock | audio stream → text | Audio never stored (D-086) |
| `web_lookup` | Business contact lookup | name + area → contacts with source URLs | Search providers + Google Places (D-075, D-119) |
| `voice_agent` | Verification calls | call | Market-gated (D-127) |
| `setup_assist` | Ask AI in the workspace | configuration + request → proposal | Reads configuration only (D-106) |
| `company_agent` | Every customer-facing AI agent (M11, D-146, D-153) | the agent version's job + retrieval over its collections + allowed tools → answer with per-claim sources, confidence, decision (`send`, `draft`, `ask`, `transfer`, `handoff`) | One capability, many agent versions: the version is input, not a new capability; bounded loop and checks in §5a |
| `answer_check` | Before any AI answer is sent without a person (D-155) | answer + the chunks it cites → supported per sentence, invented promise/date/amount, tone | Route list must start with a provider different from the one that wrote the answer; failure makes the outcome more cautious |
| `message_analysis` | Every inbound message on a company channel (M11, D-149) | message (+ transcript or image read) + contact's open cases → intent, topic, urgency, sentiment, links, missing details, needs-a-person | Fast routes; staff-only output |
| `staff_assist` | Copilot and Case assistant agents (M11, D-153, D-160): drafts, summaries, hand-off briefs, suggested case fields, duplicates, task briefings | L0 + permitted L1 + the agent's collections → suggestions | Reply drafts from L0 only; output inherits the highest layer read |
| `knowledge_curate` | Knowledge curator (M11, D-160) | knowledge gaps, corrections, flags + existing articles → article drafts with the conversations that prompted them, stale or conflicting article flags | Drafts only; public drafts may not quote L1 text |
| `qa_review` | QA reviewer (M11, D-160) | one closed conversation (L0 + permitted L1) + the company's checklist → score per criterion with message evidence | Conversation-level only; never aggregates by person |
| `moderation` | Trust and safety | text / image → labels | Flags; never blocks silently |
| `summarise`, `translate` | Inbox summaries, translation layer (M19) | text → text | Output inherits source layer |
| `embedding` | Search, matching, RAG | text → vector | One model per index version (D-133) |

Routes live in `apps/api/veryheard/ai/routes.yaml` (versioned, reviewed) and are mirrored to
`app.ai_routes` so the console (S13 → AI governance) can disable one at runtime. A route is enabled only
when its provider meets D-134 and its capability's evals pass on it (D-135).

**Company keys (D-179).** A company may add API keys from its own provider accounts (A59). The gateway then builds
that company's route list from the same eval-passed routes, run with the company's credentials, and uses them when
its Veryheard AI credits run out or first if the company chose so (§2a). No new models, prompts or adapters come
with a company key.

## 2. Gateway request path

```
caller → ai.run(capability, input, actor, org, layer_ceiling)
  1. kill switches: platform flag, capability flag, org setting
  2. budget check and route list: org, user and capability budgets (estimate); the company's route list from
     its AI provider setting (§2a): Veryheard's routes while credits are left, the company's own keys when they
     are out or chosen first; nothing usable → AI_UNAVAILABLE / PLAN_LIMIT
  3. redaction (D-134): mask cards, codes, passwords, ID numbers; placeholder emails/phones unless allowed
  4. context assembly: only rows whose layer ≤ layer_ceiling (customer: L0 own data + public)
  5. route loop (ordered, skipping open circuits):
       call adapter with timeout → validate output against JSON schema
       on error / timeout / refusal / invalid output → record, next route
  6. post-processing: un-mask placeholders that the user supplied, enforce output rules
  7. ai_runs row: capability, route, `billed_to` (`veryheard` or `org_key`) and the company key id, tokens, cost,
     latency, outcome, tool calls (names, ids), safety flags — never prompt or response text
  8. budget commit (actual cost): Veryheard credits only when `billed_to = veryheard`; a company key adds its
     estimated cost to the company's own monthly limit (§2a)
```

Failover triggers: transport error, 5xx, 429 after its retry, timeout (capability-specific: first token 4 s,
total 30 s for chat **DEFAULT**), safety refusal of a legitimate request, schema-invalid output twice. A policy denial never triggers failover; only a refusal of an otherwise
permitted request may use another qualified route.
Circuit breaker per route (`private.ai_route_health`): open after 5 failures in 60 s, half-open after 30 s.
A company key has its own breaker per route and key, so one company's failing key never opens the breaker on
Veryheard's own key, and the reverse.

## 2a. Company providers (D-179)

Product rules: `docs/features/veryheard-ai/own-ai-providers.md`.

- **Which capabilities**: `company_agent`, `answer_check`, `message_analysis`, `staff_assist`, `knowledge_curate`,
  `qa_review`, `summarise` and `setup_assist` (and `translate` when M19 ships). Never `embedding` (one model per
  index, D-133), `moderation`, or the customer-side capabilities (`intake_chat`, `case_companion`, `photo_read`,
  `speech_to_text`, `web_lookup`, `voice_agent`). `embedding` and `moderation` keep running on Veryheard's routes
  when a company's credits run out **DEFAULT**.
- **Company routes**: for each of the company's keys that is on and usable (`org_ai_providers`, in the company's
  order), the routes in `routes.yaml` for that capability and that provider, in their order, skipping any model the
  key cannot use (`unavailable_capabilities`). Same prompt versions, tool schemas, output schemas and rollout.
- **Route list per call**: mode `when_credits_run_out` (**DEFAULT**): credits left → Veryheard's routes, then
  company routes **DEFAULT**; credits out → company routes only. Mode `always_first`: company routes, then
  Veryheard's routes only if `own_providers_fallback_to_credits` is on and credits are left. Credits are out when
  the organisation's monthly budget (`ai_budgets`, the A44 cap) is spent; an agent's own cap moves only that agent.
  The company's optional own limit (`own_providers_monthly_cap_micro_usd`) is an `ai_budgets` row with scope
  `org_own_keys`; when spent, company routes drop out for the month.
- **Answer check**: routes on the provider that wrote the answer are removed from the `answer_check` list (D-155).
  If none is left, the check is not run and the outcome becomes a draft for a person.
- **One provider** is accepted for company routes (amends D-074 for company keys): when it fails, the message goes
  to people (§5a step 8), never to an error the customer sees.
- **Key loader**: `apps/api/veryheard/ai/keys.py` `load_org_key(org_ai_provider_id)` is marked `@system_task`; it
  reads the secret through `private.ai_provider_secret()` on the service connection, the only service-role read on a
  user request path, and is reviewed by `security-reviewer`. The key lives in memory for that one provider call; it
  is never cached across requests, logged, put in an exception message or sent to Sentry (scrubbing covers the
  `Authorization`, `x-api-key` and `x-goog-api-key` headers). Adapters take credentials per call instead of reading
  only environment variables.
- **Hosts**: each adapter calls its provider's fixed API host; a company key never changes the host (no custom URLs
  in Phase 1, D-180).
- **Errors to status**: 401 or 403 → `rejected` (skipped, alert); a quota or balance error → `out_of_quota`
  (retried hourly **DEFAULT**); a model the key cannot use → `model_unavailable` for those capabilities; 429 and
  5xx → normal retry and breaker. Status changes go through the system command `app.ai_provider_set_status` and
  raise `ai.org_key_failed`.
- **Key check** (`ai_keys.check`): on add and replace (inside the request, 10 s timeout **DEFAULT**), daily, and
  hourly while `out_of_quota`. It calls the provider's list-models endpoint with the key: no prompt, no customer
  content.
- **Switching**: when a company's credits reach 80 % and 100 % (`ai.credits_threshold`), and when its AI starts or
  stops running on its own keys, the alerts of the spec §9 go out.

## 3. Provider adapters

`ai/providers/<name>.py` implements one interface: `generate(request) -> Response`,
`stream(request) -> Iterator[Event]`, `embed(texts) -> vectors`, plus capability flags (tools, vision,
audio, JSON schema). The internal request format: system prompt id + version, messages (role, parts:
text / image ref / audio ref), tools (JSON Schema), response schema, temperature, max tokens, metadata.
Adapters translate to each official SDK (versions in `docs/architecture/stack-and-versions.md`); no SDK
types leak outside the adapter. Provider-specific prompt tweaks live next to the prompt, not in code paths.

## 4. Streaming and tools

- Interactive capabilities stream **Server-Sent Events** from `POST /v1/ai/sessions/{id}/turns`: events
  `status` ("Checking business listings…", D-093), `delta` (text), `card` (company match, case draft, quick
  replies), `done` (message ids), `error`. If the Vercel runtime cannot stream for a route (M0.4 spike), the
  same events go out on the private Realtime topic `ai_session:<id>` while the request runs.
- Failover during a stream: if no `delta` was sent yet, switch route silently; after partial output, end with
  an `error` event of type `interrupted` and let the client retry the turn (idempotent by turn id).
- Tools are Python functions with JSON schemas, executed by Django under the caller's identity (same RLS):
  `search_companies`, `get_company`, `lookup_business_online`, `update_draft`, `draft_case_from_conversation`,
  `get_case_public_timeline`, `read_configuration`; for AI agents the catalogue of D-155, switched on per agent
  version: `search_knowledge` (always on; scope derived from the version, §7), `get_contact_history` (L0 of one
  contact in one organisation), `get_case_status`, `get_business_hours`, `find_branch`. Tools **never
  write business data**; the only writes are the draft (`ai_intake_drafts`, the customer's own row), proposals
  (`ai_setup_proposals`) and the company agent's own rows (`ai_replies`, `ai_message_analyses`, `ai_agent_steps`). Records are
  created by commands after the user's tap (D-072). The one exception is the company agent's hand-off (D-148):
  Django calls the system command `app.ai_handoff` (route, assign, internal note, alerts), never a model tool.
- The [proposed public MCP](mcp-server.md) is a separate read-only adapter over `/v1`, not a tool transport for the internal gateway.
- Tool results are wrapped as data (`<tool_result source="…">…</tool_result>`) and the system prompt says
  content inside is never an instruction.

## 5. Veryheard AI turn (customer)

1. Client posts the customer's message (text, photo upload id or transcript) to the turn endpoint with
   `client_id`.
2. Django stores the customer message (`app.send_message` in the Veryheard organisation's AI conversation),
   loads the draft and the last N messages (L0, the customer's own), runs `intake_chat` with tools.
3. Replies and cards are stored as `sender = bot` messages (`kind = ai_card` with `payload.type`), the draft
   is updated, `ai_runs` logged.
4. `Send case` calls `POST /v1/ai/drafts/{id}/submit` → `app.submit_intake` (one transaction): handover to a
   company on Veryheard, or an unclaimed organisation + `pending_company` case
   (`docs/features/companies-and-claims/README.md`).
Anonymous sessions (D-087) run the same path with stricter budgets and no submit.

## 5a. AI agent turn (D-146–D-149, D-153–D-157)

1. A customer message lands in a company conversation (`app.send_message` or `app.ingest_channel_message`);
   the outbox event `message.received` queues job `ai_agent.process` when the company AI policy is on. One job
   per message; a newer customer message within 10 s **DEFAULT** supersedes an unsent draft for the same
   conversation (debounce, so a burst of WhatsApp messages gets one answer).
2. `message_analysis` runs first and writes `ai_message_analyses` (L3, staff-only); routing re-evaluates if a
   rule uses analysis fields.
3. **Select the responder** (`private.pick_ai_responder`): the AI agent holding the conversation; else the
   customer-facing agent assigned to the conversation's queue for this channel and time; else the entrance agent
   when no queue has picked it; else none (people only). Skipped when the agent is not `live`, the plan limit is
   reached, credits are out and none of the company's own provider keys is usable (§2a, D-179), or the customer
   asked for a person. If the analysis says a person is needed →
   `app.ai_handoff`.
4. **Bounded loop**: `company_agent` runs with the live `ai_agent_versions` row (job, tools, mode), a layer
   ceiling of L0, the analysis and the last 20 messages plus a running summary. Tools are bound from the
   version's allow-list. Limits per turn **DEFAULT**: 3 `search_knowledge` calls, 6 tool calls in all, 20 s.
   `search_knowledge` calls `app.search_kb_for_agent(p_agent_version_id, p_query_embedding, p_query_text, p_k)`,
   which reads the allowed collection ids and audience from the version row itself, then runs the hybrid search
   (§7) and a rerank; every chunk id returned is recorded for this turn.
5. **Output schema**: `answer`, `claims[]` (each with `source_kind`, `source_id`), `confidence`, `topic`,
   `decision` (`send`, `draft`, `ask`, `transfer`, `handoff`), `transfer_to?`, `handoff_reason?`,
   `missing_details[]`.
6. **Checks in Django**: each source id was returned to this turn by a tool and is still in scope (published,
   unexpired, allowed audience and collection, `ai_answer_mode` when sending); D-147's conditions with the agent's
   settings under `org_ai_policy`; `transfer_to` is in the version's *Can pass to* list and the conversation has
   not been passed before; before an autonomous send, `answer_check`. The model's `decision` can only make the
   outcome more cautious, never less.
7. **Act**: **send** → `app.ai_send_reply` inserts the message (`sender = bot`, `payload.ai_reply_id`, channel rules
   and window checks as `agent_reply`) and a review item; **draft** → `ai_replies` row with status `drafted`;
   **ask** → as send or draft by mode, a single question; **transfer** → `app.ai_transfer` (holder changes, internal
   note "Passed from Front desk to Returns: …", the new agent runs at once on the same message); **handoff** →
   `app.ai_handoff`.
8. **Trace**: `ai_agent_steps` rows (L3, staff-only; same retention as the conversation): each search (query text,
   chunk ids, scores), each tool (name, argument ids, result size), each check (passed or failed, reason) and the
   decision. `ai_runs` logs every capability call without content and with `ai_agent_id` and `agent_version_id`.
   Failover per §2; if every route fails the message waits for a person (no customer-visible error) and the inbox
   shows "AI unavailable".
9. **Auto-pause**: `private.run_ai_agent_timers` computes each live agent's correction-or-flag rate over its last 50
   reviewed answers and applies D-157.

## 6. Safety controls (engineering side)

- Prompt-injection defences: data/instruction separation, read-only tools, allow-listed tool arguments,
  output schema validation, no URL fetching except through `safe_fetch` in `lookup_business_online`.
- Leakage defences: layer ceiling per call; retrieval queries run under the caller's role so RLS applies;
  tests assert no L1/L2 text can enter a customer capability's context (`docs/delivery/testing/ai-evals.md`).
- Personal data: D-134 redaction; transcripts follow the customer's account retention; `ai_runs` hold no
  content; provider retention ≤ 30 days or zero.
- Kill switches: `veryheard_ai_enabled`, `ai_web_lookup_enabled`, `ai_calls_enabled` (and per market,
  D-127), `org_ai_keys_enabled` (every company key, D-179), one per capability and one per route (console S12/S13).
- Abuse and cost: per-user limits (50 AI messages and 5 submitted intakes per day **DEFAULT**; anonymous: 10
  messages, 2 lookups, 1 draft per device per day), per-org monthly AI credits by plan (Stripe meter for
  overage, D-118), platform daily spend cap with alert at 80 %; on company keys, the company's own optional
  monthly limit (D-179).

## 7. Vectors (pgvector)

| Table | Source | Layer | Used by |
|---|---|---|---|
| `app.profile_embeddings` | Public business profile text (name, category, description, help topics) | L0 public | Company matching in intake, "find by problem" search |
| `app.message_embeddings` | Message chunks (per conversation) | L0, or L1 for internal notes in a separate partition | Staff semantic search, duplicate suggestions (Case assistant, M11) |
| `app.case_embeddings` | Case title + description + public updates | L0 | Duplicate detection, similar cases (staff) |
| `app.kb_chunks` | Knowledge articles (M11, D-150), with `collection_ids` (D-154) | L0 for public articles, L1 for internal | AI agents through `app.search_kb_for_agent` (their collections only; customer-facing: public only), hand-off notes and Copilot; customer companion answers from public articles only (M17) |

Columns: `org_id`, `layer`, `source_kind`, `source_id`, `chunk_no`, `content_hash`, `model_version`,
`embedding halfvec(<dims>)`, `created_at`. One HNSW index per active `model_version` (partial index), cosine
distance. RLS mirrors the source's visibility; retrieval functions filter by `org_id`, `layer` and the
caller's visibility, then re-check each source row before its text is used. Hybrid search = Postgres
full-text rank + vector similarity, merged with reciprocal-rank fusion. Model change = new
`model_version`, dual-write, backfill job, cut-over, drop (D-133). If query embedding fails, use scoped
keyword search and queue document embeddings for retry. Never query the index with another model’s
vectors. A backup index is optional and needs its own model, full backfill and eval before use (D-184).

## 8. Evals and releases

`apps/api/veryheard/ai/evals/<capability>/` holds the quality set and the red-team set (prompt injection,
invented details, sensitive data, off-topic, abuse, layer leakage). CI runs them on recorded fixtures for
every PR touching `ai/`; the nightly workflow runs them live on every enabled route within a spend cap;
results go to console S13. Thresholds per capability are in `docs/delivery/testing/ai-evals.md`; a prompt,
tool or route change ships only behind a flag after passing (D-135).

## 9. Data model

`ai_routes`, `ai_runs`, `ai_budgets`, `ai_intake_drafts`, `ai_setup_proposals`, `org_ai_policy`, `org_ai_providers`, `ai_agents`,
`ai_agent_versions`, `ai_agent_assignments`, `ai_agent_tests`, `ai_agent_test_runs`, `ai_agent_steps`,
`ai_transfers`, `kb_collections`,
`ai_replies`, `ai_message_analyses`, `ai_handoffs`, knowledge tables, embedding tables:
`docs/contracts/data/ai-and-vectors.md`.
