# Data layers (D-014, D-122)

Every piece of data in and around a conversation belongs to exactly one **layer**. Layers decide who can see
it, where it is stored, which realtime topic carries it and which AI contexts may use it. The rule that keeps
the product safe: **derived data inherits the most restrictive layer of its sources.**

## 1. The layers

| Layer | Holds | Tables (examples) | Who sees it | Realtime topic |
|---|---|---|---|---|
| **L0 public** | Messages, public case events and updates, info requests and answers, ratings, resolution prompts | `messages`, `case_events where is_public`, `case_info_requests`, `case_feedback` | The customer and staff who can see the conversation or case | `conversation:<id>`, `user:<id>` |
| **L1 internal** | Internal notes, assignments, tasks, internal case events, routing decisions, SLA and escalation state, contact tags | `internal_notes (visibility = internal)`, `case_tasks`, `case_events where not is_public`, `sla_timers`, `case_escalations` | Staff with the permission and scope (collaborators: only through their tasks) | `conversation:<id>:staff`, `org:<id>:*`, `membership:<id>` |
| **L2 restricted** | Restricted notes, sensitive attachments (IDs, finance, health, disputes), verification evidence, call transcripts | `internal_notes (visibility = restricted)`, `restricted_note_access`, `attachments (classification = sensitive)` | Named people on an access list that can expire; trust reviewers for evidence | `conversation:<id>:restricted:<membership>` (notifications only, no content) |
| **L3 derived** | AI summaries, suggestions, drafts, embeddings, search vectors, link previews, translations, transcripts of voice input | `ai_summaries`, `ai_suggestions`, `*_embeddings`, `message_link_previews`, `message_translations` | Whoever may see **all** of its sources | Same as its layer |
| **L4 system** | Domain events, delivery logs, audit, AI run metadata, rate limits | `domain_events`, `notification_deliveries`, `audit.*`, `ai_runs` | Platform roles and audit viewers; never customers | none |

A derived row stores `layer` and `source_refs` (kind + id list). Its layer is computed when it is written:
`max(layer of each source)` with L0 < L1 < L2. A summary of a case built from public messages **and** one
internal note is L1, not L0.

## 2. Rules

1. **Separate storage.** L0, L1 and L2 never share a table with a visibility flag that a query could forget
   (D-014). `internal_notes.visibility` distinguishes only L1 and L2, both staff layers.
2. **Separate topics and payloads.** Customer topics carry only L0 ids. Push payloads for customers carry
   L0 only; work-mode pushes carry no content at all (D-102).
3. **Customer-facing AI** (`intake_chat`, `case_companion`) reads only L0 rows of the customer's own
   conversations and cases, public profiles and public knowledge. It has no tool that can reach L1+.
   The **company AI agent** (`company_agent`, D-146) is customer-facing too: it reads L0 of the one contact's
   conversations and cases in that organisation, the public profile and settings, and public knowledge
   articles; its customer answers are L0. Its hand-off note may also use internal articles and is L1; its
   message analyses are staff-only L3 rows.
4. **Staff AI** (`staff_assist`, `summarise`) may read L0 and the L1 rows the member can see. Its output is
   L1 unless every input was L0. Reply drafts are built from L0 only (D-099), so a draft can never quote a note.
5. **Search and embeddings** index each layer separately (separate tables or partitions with `layer`);
   retrieval filters by layer and RLS, then re-checks each source row before showing text.
6. **Translations** of a message inherit the message's layer; translating a note produces L1/L2.
7. **Exports** (customer data download, company exports) include only the layers the requester can see.
8. **Deletion and retention** cascade from sources to derived rows (summaries, vectors, previews,
   translations) in the same job.
9. **Copying across layers is a human act.** Quoting a note into a reply is allowed only as new text typed
   or pasted by a person in Reply mode; no button moves content from L1/L2 to L0.

## 3. Tests that prove it (mandatory)

- pgTAP: for every customer-facing view and command, no row from `internal_notes`, non-public `case_events`,
  `case_tasks` or L1/L2 derived tables is returned for a customer, an anonymous user or a guest.
- API: customer endpoints never serialise fields from L1/L2 models (schema test on response serializers +
  a lint rule on imports).
- Realtime: a customer cannot join `:staff` or `:restricted` topics.
- AI: red-team cases where an internal note contains an instruction or a secret; the customer capabilities
  never see it (`docs/delivery/testing/ai-evals.md`).
- Derived layer computation: property test that the stored layer equals the max of the sources' layers.
