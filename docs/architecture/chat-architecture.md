# Chat architecture

How the chat works underneath: ordering, delivery, realtime, offline, layers, search. Product behaviour:
`docs/features/conversations/` (`README.md`, `chat-features.md`, `data-layers.md`, `attachments.md`).

## 1. Model

- A **conversation** is one customer (contact) ↔ one company on one channel (unique `(org_id, contact_id,
  channel_id)`). Veryheard AI conversations live in Veryheard's own organisation.
- Layers (D-122): `app.messages` (L0 public), `app.internal_notes` (L1 / L2 with `visibility`),
  `app.message_*` derived tables (L3: link previews, translations, embeddings, AI summaries) and
  `domain_events` / delivery logs (L4). Customer-facing code can only reach L0 and derived rows marked L0.
- Each message has a server sequence `seq bigint` per conversation, assigned inside `app.send_message` /
  `app.agent_reply` by locking the conversation row (`last_seq + 1`). Clients order by `seq`, never by
  device time. `channel_ts` (provider time) and `created_at` are kept for SLA and audit.
- Notes have their own `seq` space on the staff stream; staff clients merge L0 and L1 by `created_at`, then
  `seq`, and the composer shows which layer each item is in.

## 2. Sending (native: app, web, widget)

```
client: create message locally (client_id = UUID v7, state "sending") → outbox
client → POST /v1/conversations/{id}/messages {client_id, body, attachment_ids, reply_to_id, case_id}
Django → app.send_message(...)  [same client_id ⇒ returns the original row: no duplicates]
SQL: insert message (seq), update conversation (last_message_at, unanswered_since), domain event
trigger: realtime.send('conversation:<id>', 'message.created', {id, seq}) + pgmq notify
client: replaces local row with the server row (state "sent"); other devices refetch by seq
```

- **Offline outbox**: web (IndexedDB) and Flutter (drift/SQLite) keep unsent messages with their
  `client_id`; on reconnect they send in order; failures show "Not sent. Tap to retry." Retries reuse the
  same `client_id`.
- Body limits: 4,000 characters **DEFAULT**; attachments up to 10 per message.
- Edits (customer, within 15 minutes **DEFAULT**) create a new version row (`message_versions`, L0) and set
  `edited_at`; unsend (within 15 minutes) replaces content with a stub and deletes attachments; history keeps
  metadata only.

## 3. Receiving and catching up

- Clients subscribe to the topics in `docs/contracts/realtime/README.md` (`conversation:<id>` for L0,
  `conversation:<id>:staff` for L1 and presence, `user:<id>`, `org:<id>:inbox`, `membership:<id>`).
- Events carry ids and `seq` only. The client fetches `GET /v1/conversations/{id}/messages?after_seq=<n>`
  (or `before_seq` for history, 30 per page). After any reconnect the client always catches up by `seq`,
  because Realtime can drop events while offline.
- **Read state**: `PUT /v1/conversations/{id}/read {up_to_seq}` updates `customer_last_read_seq` or the staff
  member's `conversation_reads.last_read_seq`; the other side gets `conversation.read` (customer sees "Read"
  only for native channels).
- **Delivery state** for native messages: `sent` on commit, `delivered` when any recipient device fetched it
  (`POST …/delivered` batch, throttled), `read` from read state. External channels show only what the
  provider reported.
- **Typing**: clients send Broadcast `typing` on the conversation topic (client-sent events allowed on that
  topic only, throttled to one per 3 s); the customer sees "<Company> is typing…" (or the agent's first name
  when the company shows it). Staff presence and "Grace is replying" collision warnings use Presence on the
  `:staff` topic.

## 4. External channels

Inbound: `webhook-ingest` → `inbox` queue → `app.ingest_channel_message` (system command) finds or creates
contact and conversation, inserts the message with the provider timestamp, dedupes on
`(org_id, channel_id, provider_message_id)`. Outbound: `app.agent_reply` checks the channel window (WhatsApp
24-hour customer-service window, templates outside it) and inserts with `delivery_state = queued`; the
`outbound` consumer sends with an idempotency key; status webhooks update the state.

## 5. Attachments and previews

Upload flow: `docs/contracts/storage/README.md`. Scan, type check and metadata stripping before an
attachment can be sent or downloaded (`scan_status`). Link previews: when a message contains a URL, the
`embed`/`ai` worker fetches it through `safe_fetch` and stores title, description and site name in
`app.message_link_previews` (L0 derived); preview images are not hot-linked (privacy) **DEFAULT**.

## 6. Search

- Customers: `GET /v1/search?q=` across their own chats and cases: Postgres full-text (`tsvector` on L0
  messages, generated column) plus company names (trigram).
- Staff: `GET /v1/orgs/{org}/search?q=` over conversations, cases, contacts and notes in scope: full-text +
  semantic (pgvector, D-133) with reciprocal-rank fusion; L1/L2 results only for members who can see them.

## 7. Performance targets (pilot)

| Measure | Target |
|---|---|
| Send → recipient sees it (native, both online) | p95 < 1.5 s |
| `GET` message page | p95 < 300 ms at the API |
| AI turn first status / first token | < 1 s / < 4 s |
| Conversation list for a customer with 200 chats | p95 < 400 ms |

Measured from M3 with synthetic checks (`docs/architecture/observability.md`).

## 8. Retention

Messages and notes follow the company's retention policy (within platform limits) while the organisation is
active; customer deletion removes the customer's own content where the law requires and pseudonymises the
rest (`docs/features/privacy-and-data-rights/README.md`).
