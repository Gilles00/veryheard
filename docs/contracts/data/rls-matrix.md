# RLS matrix

Every table: RLS enabled and forced, default deny. "Commands" = SQL command functions called by the API.
Customers never read L1/L2 tables (D-014, D-122).

## Tables

| Table | select | write |
|---|---|---|
| `profiles` | own row; staff see the display name of contacts' linked users, and the email only where the customer shared it (`contact_shares`), only through views | RPCs |
| `organisations`, `branches`, `teams`, `org_roles`, `queues`, `case_types`, workflows, SLA config | members (`is_member`) | `org_*` RPCs with the matching `.manage` permission |
| `business_profiles` | everyone for `active` companies and listed unclaimed ones (public fields via view `public_business_profiles`); members all fields | `org_update_profile` |
| `org_memberships`, `membership_scopes`, `org_invitations` | members with `team.manage`; own membership; invitations never by token through RLS (only `preview_invitation` / `org_accept_invitation`) | `org_*` RPCs |
| `org_security_policies` | members with `settings.manage`; every member's own requirement only through `auth_context()` | `org_update_security_policy` |
| `industries` | everyone | migrations only |
| `platform_staff` | `root` and `security_privacy`; the person's own row through `auth_context()` | `platform_add_staff`, `private.bootstrap_root` |
| `contacts` | `can_act(org, 'contacts.view')`; the linked customer sees only `contact_shares` | RPCs |
| `conversations`, `messages`, `message_reactions` | staff: `can_see_conversation`; customer: `is_my_conversation` | RPCs |
| `internal_notes`, `restricted_note_access` | staff: `can_see_*` and, for restricted, on the access list; **no customer policy ever** | RPCs |
| `attachments` | follows its owner (message, note, case) | `create_upload` / `confirm_upload` |
| `cases`, `case_events` (`is_public` only for customers), `case_info_requests`, `case_feedback` | staff: `can_see_case`; customer: `is_my_case` | RPCs |
| `case_tasks` | staff: `can_see_case` | RPCs |
| `sla_timers`, `case_escalations` | staff: `can_see_case` | jobs and RPCs |
| `notifications`, `push_devices`, `notification_preferences`, `customer_blocks` | own rows | own rows via RPCs |
| `safety_reports` | reporter (own), trust reviewers | `submit_safety_report`, `platform_*` |
| `org_audit_log` | `audit.view` | RPCs only |
| `platform_*` tables, `verification_*`, `support_access_*` | platform roles as docs/features/platform-governance/README.md; the org sees its own verification requests and support-access rows | `platform_*` RPCs |
| `ai_intake_drafts` | own rows (customer) | `veryheard-ai`, `submit_intake` |
| `ai_runs`, `notice_opt_outs` | platform roles (`product_ops`, `trust_reviewer`) | functions and jobs |
| `company_contact_points` | the customer who added the row; members after the claim | `submit_intake`, `add_company_contact`, `org_*` RPCs |
| `claim_notices`, `outreach_calls`, `org_claims`, `pending_contact_shares` | claimant (own claim, safe fields); members after the claim; trust reviewers | claim RPCs, jobs, `platform_decide_claim` |
| `domain_events`, `private.*` (including `session_step_ups`, `mfa_email_challenges`, `mfa_backup_codes`, `account_recovery_requests`, `security_events`, `security_notice_tokens`, `org_signup_answers`, `auth_admin_intents`, `session_revocations`) | none; people read their own security data only through `my_security_overview`, `my_auth_sessions` and the security-events read function | RPCs and jobs |

## Further tables

| Table | select | write |
|---|---|---|
| `message_versions`, `message_link_previews` | Same as the message | System and commands |
| `conversation_pins`, `saved_replies` | Staff who can see the conversation / per `visibility` | Commands |
| `ai_summaries` | `audience = customer`: the case's customer; `audience = staff`: staff by `layer_visible` | System |
| `*_embeddings`, `kb_chunks` | Via retrieval functions only; policies mirror sources (`layer_visible`) | System |
| `org_ai_policy`, `ai_agents`, `ai_agent_versions`, `ai_agent_assignments`, `ai_agent_tests`, `ai_agent_test_runs`, `kb_collections`, `kb_article_collections` | Members of the organisation with `ai.use` or `knowledge.view` (job text and tests: `ai.manage`) | Commands only (`ai.manage`; `knowledge.manage` for collections) |
| `ai_suggestions` | Members who can see the target and every source in `source_refs` | Commands (`apply_ai_suggestion`, `dismiss_ai_suggestion`); rows written by the system |
| `qa_checklists`, `ai_qa_reviews` | Supervisors, admins and owners in scope (`analytics.view`); never the customer; no per-person view | Commands (`org_upsert_qa_checklist`, `confirm_qa_review`); reviews written by the system |
| `ai_agent_steps`, `ai_transfers` | Staff who can see the conversation (`layer_visible`); never customers | System |
| `ai_routes`, `ai_budgets`, `embedding_models` | Platform roles (`product_ops`); org budgets: members with `ai.manage` | `platform_*` commands |
| `billing_customers`, `subscriptions`, `invoices`, `usage_records` | Members with `billing.view` | System (`jobs.billing`) and billing commands |
| `market_settings`, `app_config`, `public_milestones`, `workflow_template_library` | Everyone (public fields) | `platform_*` commands |
| `consents` | Own rows | Commands |
| `outreach_attempts` | Trust reviewers; members after the claim (safe fields) | System |
| `private.*`, `audit.deletion_receipts` | None (functions only) | System |

## Realtime and storage

Topics and bucket rules: `docs/contracts/realtime/README.md` and `docs/contracts/storage/README.md`. Policies on
`realtime.messages` use the same helpers as table RLS; `storage.objects` has no client policies (signed URLs
only).
