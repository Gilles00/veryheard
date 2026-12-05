# Decisions: chat and data layers

## Latest decisions (2026-11-25)

| ID | Decision | Why |
|---|---|---|
| D-122 | **Data layering.** Everything in and around a conversation belongs to exactly one layer: **L0 public** (messages and public case events the customer sees), **L1 internal** (internal notes, assignments, staff-only events), **L2 restricted** (restricted notes and sensitive attachments with an access list), **L3 derived** (AI summaries, suggestions, embeddings, search rows, translations), **L4 system** (audit, domain events, delivery logs). Each layer has its own tables, RLS policies, realtime topics and storage paths. A derived row records its sources and **inherits the most restrictive layer among them**; customer-facing AI retrieves only L0 rows of the customer's own conversations plus public profiles and public knowledge. Spec: `docs/features/conversations/data-layers.md` | Makes leakage structurally impossible as AI, search and translation multiply the copies of each message; extends D-014 |
| D-136 | **Chat feature set at launch** (spec `docs/features/conversations/chat-features.md`): text with a safe Markdown subset, replies, reactions, edits within the window, unsend within 15 minutes **DEFAULT** (customer and staff, public layer only, leaves a "message removed" stub), delivery and read states, typing and presence, offline outbox with client UUIDs, attachments (images, documents, voice notes later Q-022) with scanning, link previews fetched server-side through the SSRF-safe fetcher, case chips and structured cards (case update, information request, resolution prompt, AI cards), mentions and restricted notes for staff, pinned messages and saved replies for staff, keyword search for customers and keyword + semantic search for staff. Automatic translation is Phase 2 (M19) as an L3 layer | The chat is the product's surface for both sides; scoping it now stops one-off features later |

## Foundation decisions

| ID | Decision | Why |
|---|---|---|
| D-014 | Customer-visible messages (`messages`) and internal notes (`internal_notes`) are **separate tables**. No customer policy, view or realtime topic ever touches `internal_notes` | Blueprint principle 3 and §9.2; makes leakage structurally impossible, not a filter someone can forget |
| D-020 | Every create from a client carries a client-generated UUID (`p_client_id`). It is unique per sender; a replay returns the original row instead of a duplicate | Flutter offline sending and retries; blueprint §10.2 rule 24 |
| D-022 | Realtime uses **private Broadcast channels with Realtime Authorization** (topics in `docs/contracts/README.md` → Realtime); Postgres Changes only for low-volume tables. Check the installed Supabase version's API at M3 and record it here | Scales better for chat; RLS-checked topics |
