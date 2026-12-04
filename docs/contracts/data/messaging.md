# Data: messaging (M3)

Rules: `docs/features/conversations/`. Implementation: `docs/architecture/chat-architecture.md`.

## Tables

- `channels` (tenant): `kind`, `name`, `status`, `config jsonb` (non-secret), `vault_secret_id?` (D-023),
  `is_default_native`.
- `contacts` (tenant): `user_id?` (linked Veryheard account), `display_name`, `phone?` (only from the company's own channels such as WhatsApp; never copied from a Veryheard account, D-095), `email?` (from the company's channels, or shared by the customer),
  `external_ids jsonb` (WhatsApp id, email address), `tags text[]`, `consent jsonb`, `merged_into_id?`,
  `is_restricted` (company restricted this customer). Unique `(org_id, user_id)` where `user_id` not null.
- `contact_shares`: `org_id`, `contact_id`, `user_id`, `shared_fields text[]`, `at` (the D-008 record).
- `queues` (tenant): `name`, `branch_id?`, `team_id?`, `is_default`, `is_active`. (Created in M3 so
  conversations have a home; rules in M10.)
- `conversations` (tenant): `contact_id`, `channel_id`, `external_thread_id?`, `status`, `queue_id`,
  `assignee_membership_id?`, `last_message_at`, `last_customer_message_at`, `unanswered_since?`,
  `customer_last_read_at`, `is_muted_by_customer`, `is_archived_by_customer`, `is_pinned_by_customer` (pins
  proper in M15). Unique `(org_id, contact_id, channel_id)`.
- `conversation_reads` (tenant): `conversation_id`, `membership_id`, `last_read_at` (staff read state).
- `messages` (tenant, **customer-visible only**, D-014): `conversation_id`, `case_id?`, `kind`, `sender`,
  `sender_user_id?`, `sender_membership_id?`, `acting_provider_org_id?` (BPO, internal attribution), `body`,
  `payload jsonb` (case update, info request fields, milestone), `reply_to_id?`, `delivery_state`,
  `provider_message_id?`, `channel_ts`, `ingested_at`, `edited_at?`, `deleted_for_customer_at?`, `client_id`,
  `created_by`. Unique `(org_id, channel_id, provider_message_id)` where not null. A message the company AI
  agent sent has `sender = bot` and `payload.ai_reply_id`; a reply an agent sent from an AI draft has
  `sender = staff` and `payload.ai_drafted = true` (D-147).
- `internal_notes` (tenant): `conversation_id?`, `case_id?`, `visibility`, `author_membership_id`, `body`,
  `mentions uuid[]`, `client_id`.
- `restricted_note_access` (tenant): `note_id`, `membership_id`, `expires_at?`.
- `attachments` (tenant): `owner_kind` (`message`, `note`, `case_info`, `evidence`), `owner_id`, `storage_path`,
  `mime`, `size_bytes`, `classification`, `scan_status` (`not_scanned`, `clean`, `blocked`), `uploaded_by`.
- `message_reactions` (tenant): `message_id`, `user_id`, `emoji`; unique per user per message.

## Further tables and columns (D-122, D-136)

- `conversations.last_seq bigint not null default 0`, `customer_last_read_seq bigint`,
  `conversation_reads.last_read_seq bigint` (replace read timestamps for ordering).
- `messages.seq bigint not null` with `unique (org_id, conversation_id, seq)`; `messages.removed_at`
  (unsend) and `messages.search_document tsvector` (generated, L0).
- `message_versions` (tenant, L0): `message_id`, `version_no`, `body`, `edited_at` — edit history.
- `message_link_previews` (tenant, L3 with the message's layer): `message_id`, `url`, `title`, `site_name`,
  `description`, `fetched_at`, `status`.
- `message_translations` (tenant, M19): `message_id`, `language`, `body`, `layer`, `model_route`.
- `conversation_pins` (tenant, L1): `conversation_id`, `message_id`, `pinned_by`, `at`; at most 5 per conversation.
- `saved_replies` (tenant, L1): `name`, `body`, `variables text[]`, `case_type_ids uuid[]`, `visibility`
  (`personal`, `team`, `org`), `owner_membership_id`.
- `internal_notes.seq bigint` (staff stream ordering) and `internal_notes.search_document tsvector` (L1/L2).
- `attachments.scan_status` uses enum `scan_status`; adds `width`, `height`, `sha256`, `metadata_stripped_at`.
