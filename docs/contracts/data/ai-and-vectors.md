# Data: AI and vectors (M7, M8, M10, M11, M17)

Platform: `docs/architecture/ai-platform.md`. `ai_intake_drafts` and `ai_runs` are defined in
`claims-and-outreach.md` → AI intake and claiming; their further columns are below.

## AI routing, runs and budgets (M7)

- `ai_routes` (platform): `capability ai_capability`, `position`, `provider`, `model`, `settings jsonb`
  (temperature, max tokens, region), `prompt_version`, `is_enabled`, `eval_passed_at`, `terms_checked_at`
  (D-134), `rollout_pct`; unique `(capability, position)`. Mirrors `apps/api/veryheard/ai/routes.yaml`.
- `ai_runs` (platform, append-only): adds `capability`, `route_id`, `failover_from_route_id?`,
  `cost_micro_usd`, `org_id?`, `user_id?`, `layer_ceiling data_layer`, `billed_to ai_billed_to` (default
  `veryheard`) and `org_ai_provider_id?` (D-179); still **no prompt or response text**. Only `veryheard` rows count
  towards AI credits and `usage_records`.
- `ai_budgets`: `scope` (`platform`, `org`, `user`, `capability`, `org_own_keys` for the company's optional limit on
  its own keys, D-179), `scope_id?`, `period` (`day`, `month`), `limit_micro_usd`, `spent_micro_usd`,
  `period_start`; checked before and committed after each call.
- `private.ai_route_health`: `route_id`, `org_ai_provider_id?` (null = Veryheard's own key; one breaker per route
  and company key, D-179), `state route_state`, `failures`, `window_started_at`, `opened_at`.

### AI evaluation runs (M7.6, D-135/D-184)

`ai_eval_runs` stores metadata for an evaluated capability and exact route: route ID, capability,
provider/model snapshot, prompt and fixture-set revisions, mode, input sample count, aggregate metrics,
pass/fail, safe failure codes, cost estimate and timestamps. No prompts, customer content, secrets,
or raw provider outputs. Keep launch qualification runs platform-only and separate from per-tenant
agent test runs. Console S13 reads the authorised summary; no direct client database access. Record
D-052 schema, access policy and write mechanism in separate implementation work items.

## Setup assist (M10, D-106)

- `ai_setup_proposals` (tenant): `created_by`, `page`, `prompt`, `items jsonb` (each: id, kind, target,
  before, after, command, args, requires_mfa), `status` (`proposed`, `applied`, `partly_applied`,
  `discarded`, `expired`), `applied_items`, `applied_at?`, `expires_at` (24 hours **DEFAULT**). Readable by its
  creator and admins; written by the setup-assist service and `apply_setup_proposal`.

## AI agents and knowledge (M11, D-146–D-150, D-153–D-159)

Specs: `docs/features/veryheard-ai/ai-agents.md` (the team of AI agents) and `company-agent.md` (rules every
customer-facing agent follows). All tenant tables carry `org_id` and RLS by membership.

- `kb_articles` (tenant): `title`, `audience` (`public`, `internal`, `bpo`), `ai_answer_mode`
  (`draft_only`, `may_answer`; only for `public`), `case_type_ids uuid[]`, `owner_membership_id`,
  `review_by date?`, `current_version_id?`, `status` (`draft`, `published`, `archived`). Changing
  `ai_answer_mode` to `may_answer` requires `ai.manage` at `aal2` and is audited.
- `kb_article_versions` (tenant, immutable once published): `article_id`, `version`, `body` (Markdown),
  `source_id?`, `created_by` (membership or `veryheard_ai`), `published_by?`, `published_at?`.
- `kb_collections` (tenant, D-154): `name`, `description`, `audience` (`public`, `internal`), `owner_membership_id`,
  `is_default boolean` (one default per audience), `archived_at?`. A public collection accepts only public articles.
- `kb_article_collections` (tenant): `article_id`, `collection_id`; primary key on both; every article has at least
  one row (checked by `app.kb_upsert_article`).
- `kb_sources` (tenant): `kind` (`url`, `file`), `url?` (must be on a verified domain of the organisation),
  `storage_path?`, `status` (`pending`, `extracted`, `failed`), `last_checked_at`, `content_hash`, `next_check_at`
  (weekly **DEFAULT**), `collection_id` (where its drafts land); extraction creates article drafts only.
- `org_ai_policy` (tenant, one row per organisation; replaces the single agent's settings, D-157): `enabled`,
  `max_mode ai_agent_mode` (`approve_first` or `answer_then_review`), `confidence_floor numeric(3,2)` (0.60–0.95),
  `always_person_topics text[]`, `always_person_case_type_ids uuid[]`, `analysis_enabled`, `alert_emails citext[]`,
  `alert_membership_ids uuid[]`, `review_target_minutes` (business minutes), `handoff_message_enabled`,
  `auto_pause_pct` (5–30, default 15), `monthly_credit_cap_micro_usd?`, `updated_by`, `updated_at`. Written only by
  `app.org_set_ai_policy` (`ai.manage`; `aal2` when `max_mode` becomes `answer_then_review`). D-179 adds
  `own_providers_mode ai_own_providers_mode` (default `when_credits_run_out`), `own_providers_fallback_to_credits
  boolean` (default true) and `own_providers_monthly_cap_micro_usd?`, written only by `app.org_set_ai_provider_usage`
  (`ai.manage` at `aal2`).
- `ai_agents` (tenant, D-153): `name` (job words; first names refused **DEFAULT**), `role ai_agent_role`
  (`front_desk`, `specialist`, `after_hours`, `copilot`; Phase 2 adds `case_assistant`, `knowledge_curator`,
  `qa_reviewer`), `audience` (`customer`, `team`; derived from the role), `status ai_agent_status` (`draft`, `live`,
  `paused`, `auto_paused`, `archived`), `live_version_id?`, `draft_version_id?`, `paused_reason?`,
  `monthly_credit_cap_micro_usd?`, `created_by`, `created_at`. Live customer-facing agents per organisation are
  limited by plan (D-158), checked by `app.ai_agent_publish` and `app.ai_agent_set_status`.
- `ai_agent_versions` (tenant, immutable once published): `agent_id`, `version`, `job jsonb` (`helps_with`,
  `tone`, `tone_note`, `never`, `handoff_when`; 2,000 characters in all), `collection_ids uuid[]` (customer
  audience: public collections only, enforced by a trigger), `standard_sources text[]` (`profile`, `hours`,
  `branches`, `contact_history`, `case_status`), `tools text[]` (from the D-155 catalogue; `search_knowledge`
  always), `mode ai_agent_mode`, `mode_overrides jsonb` (per `channel_kind` or `case_type_id`),
  `confidence_threshold` (≥ the policy floor), `extra_always_person_topics text[]`, `reviewer_membership_ids uuid[]`
  (empty = members of its queues), `handoff_queue_id?` (null = routing rules), `can_pass_to uuid[]` (agent ids),
  `status` (`draft`, `published`, `superseded`), `test_run_id?`, `created_by`, `published_by?`, `published_at?`.
- `ai_agent_assignments` (tenant, D-156): `agent_id`, `target` (`entrance`, `queue`), `queue_id?`, `channels
  channel_kind[]`, `hours` (`any`, `outside_business_hours`, `queue_offline`). Unique: one customer-facing agent per
  `(org, entrance)` and per `queue_id`; one Copilot per `queue_id`.
- `conversations` adds `ai_holder_agent_id?` (the AI agent holding it, D-156) and `ai_passes smallint default 0`.
- `ai_agent_tests` (tenant): `agent_id`, `question`, `channel`, `expect` (`answers`, `asks`, `passes_to`,
  `hands_off`), `must_mention text[]`, `must_not_mention text[]`, `passes_to_agent_id?`, `created_by`
  (membership or `veryheard_ai` for suggestions a person kept).
- `ai_agent_test_runs` (tenant): `agent_version_id`, `results jsonb` (per test: passed, decision, answer excerpt,
  source ids), `passed`, `failed`, `started_by`, `finished_at`. Publish needs the rules of D-157.
- `ai_agent_steps` (tenant, L3 staff-only; retention of its conversation): `ai_reply_id?`, `conversation_id`,
  `trigger_message_id`, `agent_version_id`, `step_no`, `kind` (`search`, `tool`, `check`, `decision`),
  `detail jsonb` (query text, chunk ids and scores, tool name and argument ids, check result and reason), `created_at`.
- `ai_suggestions` (tenant, L1; moved from M17 to M11 by D-160): `ai_agent_id`, `agent_version_id`, `kind`
  (`case_fields`, `duplicate`, `related_case`, `task_briefing`, `article_draft`, `article_stale`), `target_kind`
  (`conversation`, `case`, `task`, `kb_article`), `target_id`, `payload jsonb` (suggested values, related ids,
  briefing text, article version id), `source_refs jsonb`, `layer data_layer` (the highest layer read), `status`
  (`proposed`, `applied`, `dismissed`, `expired`), `decided_by?`, `decided_at?`, `created_at`. Shown only to members
  who can see `target_id` and every source in `source_refs`; applied only through the normal commands.
- `qa_checklists` (tenant, D-160): `name`, `criteria jsonb` (each: id, text, weight, `applies_to` channel or case
  type), `queue_ids uuid[]`, `case_type_ids uuid[]`, `sample_pct` (default 10), `min_per_week` (default 20),
  `is_active`, `updated_by`. Written by `app.org_upsert_qa_checklist` (`analytics.view` + `ai.manage`).
- `ai_qa_reviews` (tenant, L3 staff-only): `conversation_id`, `case_id?`, `checklist_id`, `ai_agent_id`,
  `scores jsonb` (per criterion: met / partly / not met / not applicable, with evidence message ids), `overall`,
  `answered_by_ai boolean`, `status` (`proposed`, `confirmed`, `disputed`), `confirmed_by?`, `confirmed_at?`,
  `created_at`. **No column names a staff member and no view aggregates by person** (D-160); reports group by queue,
  channel, case type and AI agent. Retention follows the conversation.
- `ai_transfers` (tenant, L1): `conversation_id`, `from_agent_id`, `to_agent_id`, `trigger_message_id`, `note_id`,
  `created_at`.
- `ai_replies` (tenant, L3 until sent): `conversation_id`, `trigger_message_id`, `mode_at_creation`, `status
  ai_reply_status`, `body`, `claims jsonb` (source kind + id per claim), `confidence`, `topic`, `route_id`,
  `message_id?` (set when sent), `ai_agent_id`, `agent_version_id`, `sent_by` (`ai`, membership id), `review_outcome?` (`approved`, `corrected`,
  `flagged`), `reviewed_by?`, `reviewed_at?`, `flag_reason?`, `review_due_at?`, `created_at`. Only one
  `drafted` row per conversation (a newer one supersedes it).
- `ai_message_analyses` (tenant, staff-only L3; never in customer views): `message_id` (unique), `intent`,
  `topic`, `case_type_id?`, `urgency`, `sentiment`, `related_case_ids uuid[]`, `missing_details text[]`,
  `needs_person boolean`, `needs_person_reason ai_handoff_reason?`, `suggested_queue_id?`, `model_version`,
  `created_at`.
- `ai_handoffs` (tenant, L1): `conversation_id`, `trigger_message_id`, `ai_agent_id?`, `reason ai_handoff_reason`,
  `note_id` (the internal note), `routed_queue_id?`, `assigned_membership_id?`, `alerts jsonb` (channel,
  recipient kind, sent at), `picked_up_at?`, `supervisor_alerted_at?`, `created_at`.
- Commands: `app.org_set_ai_policy`, `app.ai_agent_create`, `app.ai_agent_save_draft`, `app.ai_agent_publish`
  (tests, plan limit, `aal2` rules of D-157), `app.ai_agent_set_status` (pause, resume, archive; supervisors may
  pause agents in their queues), `app.ai_agent_assign`, `app.ai_agent_upsert_test`, `app.kb_upsert_collection`,
  `app.apply_ai_suggestion`, `app.dismiss_ai_suggestion`, `app.org_upsert_qa_checklist`,
  `app.confirm_qa_review`, `app.ai_send_reply` (system), `app.ai_transfer` (system), `app.ai_handoff` (system),
  `app.send_ai_draft(p_ai_reply_id, p_body?, p_client_id)` (agent; `ai.use` + `conversations.reply`),
  `app.discard_ai_draft`, `app.review_ai_reply(p_ai_reply_id, p_outcome, p_reason?)`,
  `app.kb_upsert_article`, `app.kb_publish_version`, `app.kb_add_source`.
- `messages.payload` adds `ai_reply_id` (AI-sent: `sender = bot`) and `ai_drafted boolean` (agent-sent draft).
- Retention: `ai_replies` and `ai_message_analyses` follow their conversation's retention and are deleted with
  it; `ai_handoffs` follow the internal note.

## Company AI providers (M11, D-179)

Spec: `docs/features/veryheard-ai/own-ai-providers.md`; gateway: `docs/architecture/ai-platform.md` §2a.

- `org_ai_providers` (tenant): `provider ai_provider`, `label?` (≤ 60 characters),
  `vault_secret_id uuid` (reference to the Supabase Vault secret; never selected by any view, endpoint or export),
  `key_hint text` (the key's last 4 characters), `position smallint` (the company's order), `is_enabled boolean`,
  `status org_ai_key_status`, `unavailable_capabilities ai_capability[]` (tasks whose model the key cannot use),
  `last_checked_at?`, `next_check_at?`, `last_error_code?` (Veryheard's error class only, never the provider's
  message text), `last_used_at?`, `terms_confirmed_by`, `terms_confirmed_at`, `created_by`, `updated_by`,
  `updated_at`, `removed_at?`. Unique `(org_id, provider) where removed_at is null`; at most 3 live rows per
  organisation **DEFAULT**. RLS: members with `ai.manage` read their organisation's rows (without
  `vault_secret_id`, through the view `app.v_org_ai_providers`); writes only through the commands below.
- Commands (Django calls them only after the provider check of the spec §7):
  `app.org_add_ai_provider(p_provider, p_secret, p_key_hint, p_label, p_unavailable_capabilities, p_status,
  p_client_id)` (`ai.manage` at `aal2`; `security definer`, `search_path = ''`; creates the Vault secret with
  `vault.create_secret` and the row in one transaction; `p_secret` is always a bind parameter, never part of SQL
  text, and statement logging is off for this function); `app.org_replace_ai_provider_key(p_id, p_secret,
  p_key_hint, p_unavailable_capabilities, p_status)` (new secret, old secret deleted in the same transaction);
  `app.org_update_ai_provider(p_id, p_label?, p_is_enabled?, p_position?)`; `app.org_remove_ai_provider(p_id)`
  (deletes the Vault secret at once and sets `removed_at`; the row stays for the audit trail);
  `app.org_set_ai_provider_usage(p_mode, p_fallback_to_credits, p_monthly_cap_micro_usd?)`;
  `app.ai_provider_set_status(p_id, p_status, p_error_code?, p_unavailable_capabilities?)` (system: gateway and the
  `ai_keys.check` job). Each writes `domain_events` (`ai.org_key_changed`, `ai.org_key_failed`) and an audit entry
  without the key.
- `private.ai_provider_secret(p_org_ai_provider_id) returns text`: `security definer`, `search_path = ''`, returns
  the decrypted key of a row that is not removed; `revoke execute … from public, anon, authenticated`; granted only
  to the API's service role, and called only by the gateway's key loader (`ai-platform.md` §2a).
- pgTAP: no role but the service role can read a secret or `vault_secret_id`; a member of another organisation, a
  member without `ai.manage`, and a session without `aal2` can neither read nor change a row; removing deletes the
  Vault secret; no view, function result or `domain_events` payload contains the key.

## Embeddings (M7, D-133)

Common columns for every embedding table: `org_id uuid` (null only for platform-public sources), `layer
data_layer not null`, `source_kind text`, `source_id uuid`, `chunk_no int`, `content_hash bytea`,
`model_version text not null`, `embedding halfvec(<dims>) not null`, `created_at`. Unique
`(source_kind, source_id, chunk_no, model_version)`. One HNSW index per active `model_version`
(`using hnsw (embedding halfvec_cosine_ops) where model_version = '<v>'`).

| Table | Source | Layer | RLS |
|---|---|---|---|
| `profile_embeddings` | Public business profile text | L0 | Readable through `app.match_companies_semantic()` only (returns public fields) |
| `message_embeddings` | `messages` chunks; internal notes in a separate partition `layer = l1_internal` | L0 / L1 / L2 | Same visibility as the source row (`can_see_conversation` + note access); never for customers |
| `case_embeddings` | Case title, description, public updates | L0 | Staff with `cases.view` in scope |
| `kb_chunks` (M11, D-150) | Knowledge article versions; adds `collection_ids uuid[]` (GIN index), refreshed when an article's collections change (D-154) | L0 public articles, L1 internal | AI agents only through `app.search_kb_for_agent` (scope from the agent version); customers: public articles only through the companion; staff: by audience |

- `embedding_models` (platform): `model_version` (PK), `provider`, `model`, `dims`, `status` (`active`,
  `backfilling`, `retired`), `activated_at`.
- `app.search_kb_for_agent(p_agent_version_id, p_query_embedding, p_query_text, p_k)` (D-154): `security definer`,
  callable only by the AI service role; reads `collection_ids`, the agent's audience and `org_id` from the version
  row, searches only published, unexpired chunks whose `collection_ids` overlap, and returns chunk ids with scores.
  pgTAP proves it never returns a chunk outside the version's collections, an internal chunk to a customer-facing
  agent, or another organisation's chunk.
- Retrieval functions (`app.search_*_semantic(query_embedding, …)`) run under the caller's role, filter by
  `org_id`, `layer` and `model_version`, and return source ids; the API re-reads source rows through RLS before
  using any text.
- Deletion: deleting a source deletes its vectors in the same job (privacy pipeline).

## Further columns of `ai_intake_drafts`

Adds `session_id`, `is_anonymous boolean`, `device_hash` (anonymous limits, D-087), `expires_at` (7 days for
unsent anonymous drafts), `place_id?` for a Google-matched company (D-119).
