# Realtime contract (D-022, D-122)

Clients join **private** Broadcast channels (`config: { private: true }`) with their Supabase session. Joining is
authorised by RLS policies on `realtime.messages` that parse `realtime.topic()` and call the same helpers as table
RLS. Events are sent by SQL (`realtime.send()` from triggers and `emit_event`); payloads carry ids, `seq` and small
non-sensitive fields only. **Payloads are hints: clients refetch through the API.** After any reconnect, clients
rejoin and catch up (`after_seq`), because events can be missed while offline.

## Topics

| Topic | Who may join | Layer | Events (payload) | Client may send |
|---|---|---|---|---|
| `user:<user_id>` | That user | L0 | `conversation.updated` {conversation_id}, `case.updated` {case_id}, `notification.created` {id}, `needs_you.changed` {} | No |
| `conversation:<id>` | The customer and staff who can see it | L0 | `message.created` {id, seq}, `message.updated` {id, seq}, `message.removed` {id}, `message.delivery` {id, state}, `conversation.read` {side, up_to_seq} | `typing` {side} (throttled 1 per 3 s) |
| `conversation:<id>:staff` | Staff who can see it | L1 | `note.created` {id}, `assignment.changed` {}, `pin.changed` {} ; Presence: viewing/typing members | Presence only |
| `conversation:<id>:restricted:<membership_id>` | That member, while on the access list | L2 | `restricted_note.created` {id} | No |
| `org:<org_id>:inbox` | Members with `conversations.view` | L1 | `conversation.changed` {conversation_id, queue_id} | No |
| `org:<org_id>:cases` | Members with `cases.view` | L1 | `case.changed` {case_id}, `sla.changed` {case_id} | No |
| `membership:<id>` | That member | L1 | `assigned` {kind, id}, `mentioned` {note_id}, `escalated` {case_id, level}, `task.assigned` {task_id} | No |
| `ai_session:<id>` | The session's owner | L0 | Fallback stream for AI turns: `status`, `delta`, `card`, `done`, `error` (same shapes as the SSE events) | No |

Customer clients never subscribe to `:staff`, `:restricted`, `org:*` or `membership:*` topics; policies refuse it
and tests prove it (`docs/delivery/testing/tenant-isolation.md`).

## Rules

- Topic names are built only from ids; no names, emails or text in topics.
- Typing events on `conversation:<id>` carry only `side` (`customer` or `company`) and, when the company shows
  names, the agent's first name.
- Presence on staff topics carries `membership_id` and state (`viewing`, `typing`), never content.
- BPO (Phase 3): client topics are refused after a grant ends.
- Adding a topic or event is a contract change (`docs/contracts/changelog.md`).
