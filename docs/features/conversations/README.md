# Conversations

The chat between a customer and a company, and the staff layers around it. Implementation:
`docs/architecture/chat-architecture.md`. Feature catalogue: `chat-features.md`. Layers: `data-layers.md`.
Files: `attachments.md`.

## Conversation rules

- A **conversation** is the persistent relationship between one customer (a `contact`) and one company on one
  channel. Unique per `(org_id, contact_id, channel_id)`. It is never deleted; it can be `open`, `snoozed` or
  `closed` and reopens automatically when the customer writes again.
- A conversation can be **assigned** to one membership (who is handling the chat) and sits in one queue. This is
  separate from case ownership.
- **Unanswered**: the last customer message has no later public reply from the company. Inbox counts and the
  `unattended` escalation use this.
- **Read state**: the customer's `customer_last_read_at` is recorded by our own clients, so native read ticks
  are real. External channels show only what the provider reports (§13).
- A customer **starts** a conversation from a company profile, link, QR code or the widget (`start_conversation`),
  or through **Veryheard AI**, which hands over a confirmed summary (`submit_intake`, `docs/features/veryheard-ai/README.md`).
  The first time they contact a company they see the sharing notice (D-008).
- Customers can **block** a company (no new messages either way; history kept) and **report** it.
- Companies cannot start a conversation with someone who never contacted them, except through an external
  channel's own rules (WhatsApp templates to opted-in contacts, Phase 2).

## Message visibility and the composer

Three levels (docs/features/conversations/data-layers.md): public, internal, restricted. Staff compose in two modes: **Reply** (public,
sent through the conversation's channel) and **Internal note** (never sent). A note can mention people
(`@name`), which notifies them. Restricted notes have an access list.

## Message kinds

| Kind | Sent by | Layer | Shows as |
|---|---|---|---|
| `text` | customer, staff, bot | L0 | Bubble (safe Markdown subset: bold, italic, links, lists, line breaks) |
| `attachment` | customer, staff | L0 | Image grid or file tile (after scan) |
| `case_update` | staff (`publish_case_update`) | L0 | Update card with the case chip |
| `case_milestone` | system | L0 | Milestone line ("Assigned to the Support team") |
| `info_request` | staff (`request_customer_info`) | L0 | Form card with fields and document slots |
| `resolution_prompt` | system on `resolved` | L0 | "Was your issue resolved?" Yes / No |
| `system` | system | L0 | Neutral centred line (sharing notice, company joined, unverified warning) |
| `ai_card` | bot | L0 | `payload.type`: `quick_replies`, `company_match`, `case_draft`, `status_steps`, `case_opened` |
| Internal note | staff (`add_internal_note`) | L1 / L2 | Yellow note with lock (workspace and work mode only) |

Clients render unknown `kind` or `payload.type` values as plain text (never crash).

## Who may write

| Writer | Can | Cannot |
|---|---|---|
| Customer | Text, attachments, replies, reactions, edit/unsend within windows, answer info requests | Post into a conversation the company has blocked or restricted; contact a company that does not accept conversations (`NOT_REACHABLE`) |
| Staff with `conversations.reply` | Public replies through the conversation's channel (window rules per channel) | Edit after 15 minutes **DEFAULT**; unsend customer messages |
| Staff with `conversations.note` | Internal notes with mentions; restricted notes with `notes.restricted` | Turn a note into a public message (notes are never sent; copying text is a deliberate new reply) |
| Bot (Veryheard AI) | Messages and cards in Veryheard AI conversations only | Post in a company conversation |
| System | Milestones, notices, delivery updates | — |
