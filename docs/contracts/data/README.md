# Data contract

Target schema, built milestone by milestone (`docs/delivery/roadmap/`); never create tables for later milestones
early. Columns listed are the important ones; the PR that builds a table records the final definition in the
domain file. Ownership and migration rules: `docs/architecture/database-ownership.md`.
**Unqualified table names are in schema `app`**; helpers and system tables in `private`; audit tables in
`audit`.

| File | Tables |
|---|---|
| `enums.md` | All enums |
| `identity.md` | Profiles, organisations, roles, memberships, scopes, invitations, platform staff, audit, events, config |
| `profiles-and-links.md` | Business profiles, industries, links, blocks, safety reports, places |
| `messaging.md` | Channels, contacts, conversations, messages, notes, attachments, reactions, previews, pins |
| `cases-and-workflows.md` | Case types, workflows, milestones, cases, events, tasks, info requests, feedback |
| `service-levels.md` | Calendars, SLA policies, timers, escalation rules and firings |
| `notifications.md` | Notifications, devices, preferences, deliveries |
| `operations.md` | Routing, queue members, saved views |
| `channels.md` | Channel connections, inboxes, outbound jobs, webhooks, API keys |
| `billing.md` | Plans, subscriptions, seats, usage, invoices, Stripe mirror |
| `governance.md` | Verification, support access, flags, moderation, markets, app config |
| `privacy.md` | Privacy requests, retention, legal holds, consents |
| `ai-and-vectors.md` | AI routes, runs, budgets, setup proposals, embeddings |
| `claims-and-outreach.md` | AI intake drafts, contact points, calls, notices, claims, opt-outs |
| `platform-internals.md` | Idempotency keys, rate limits, nonces, provider inbox, dead letters, event routes, health |
| `functions.md` | Helpers, command functions by milestone, system functions |
| `rls-matrix.md` | Who may read and write each table; views |
| `tests.md` | Mandatory pgTAP tests |

## Conventions

- Schemas: `app` (business tables, views, command functions), `private` (helpers, system functions, inboxes,
  job state), `audit` (append-only audit). None is exposed through the Data API (D-111).
- Tables plural `snake_case`; PK `id uuid default gen_random_uuid()` (UUID v7 from clients for `client_id`);
  `created_at timestamptz not null default now()`; mutable tables `updated_at` via `private.set_updated_at()`.
- **Tenant tables**: `org_id uuid not null references app.organisations(id)`, index on `org_id` (first column of
  composite indexes), `unique (org_id, id)`, child FKs `(org_id, parent_id) references parent (org_id, id)`
  (D-013).
- RLS enabled **and forced** on every table, default deny. Privileges: `revoke all … from anon, authenticated`,
  then `grant select` where a policy allows reads; writes only through command functions.
- Functions: `security definer` only where needed, `set search_path = ''`, fully qualified names (type names too in
  definer bodies, and the caller from `private.uid()`, D-199),
  `revoke execute … from public, anon`, explicit grants (`authenticated`, `anon` for public commands,
  `service_worker` for system functions).
- Every command starts with: authenticated → active profile → load target row → `org_id` from the row → active
  organisation → permission check (`private.can_act`) → `aal2` where required → validation.
- Error codes are raised as `P0001` with the code as the message (list: `docs/contracts/http/README.md`).
- Client creates carry `p_client_id uuid`; tables receiving client creates have `unique (created_by, client_id)`
  (D-020).
- Money `amount_minor bigint` + `currency char(3)` (D-024). Phones E.164 text (businesses and staff only,
  D-095). Times `timestamptz` UTC (D-025). Emails `citext`.
- Append-only tables (`case_events`, `audit.*`, `domain_events`): no update or delete grants, plus a trigger
  that raises.
- Migration names: `<timestamp>_m<milestone>_<what>.sql`. One migration per PR (D-052).
- Every table that holds personal data appears in the inventory in
  `docs/features/privacy-and-data-rights/README.md`.

## Later

Directory and claims (M15): `pins (user_id, org_id, position)`, `case_claims`. Analytics (M16): rollup tables.
Knowledge and AI agents (M11, D-150, D-153–D-159): `kb_articles`, `kb_article_versions`, `kb_collections`,
`kb_article_collections`, `kb_sources`, `kb_chunks`, `org_ai_policy`, `ai_agents`, `ai_agent_versions`,
`ai_agent_assignments`, `ai_agent_tests`, `ai_agent_test_runs`, `ai_agent_steps`, `ai_transfers`, `ai_replies`,
`ai_message_analyses`, `ai_handoffs`, `ai_suggestions`, `qa_checklists`, `ai_qa_reviews` (`ai-and-vectors.md`;
D-160). Knowledge-linked macros (M17): `macros`. BPO (M20+):
`delegation_grants`, `grant_scopes`, `grant_agents` and RPC `transfer_case_to_client`, `shifts`, `skills`, `membership_skills`, `qa_scorecards`,
`qa_reviews`, `coaching_notes`, `client_contracts`.
