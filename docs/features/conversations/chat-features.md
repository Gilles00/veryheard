# Chat features (D-136)

The full chat feature set, with rules. **Launch** = first release; **P2** = Phase 2. Layers: `data-layers.md`.

## Composing and sending

| Feature | Who | Rules | When |
|---|---|---|---|
| Text with safe formatting | Everyone | Markdown subset (bold, italic, links, bullet and numbered lists, line breaks); rendered by an allow-list renderer; 4,000 characters **DEFAULT** | Launch |
| Reply to a message | Everyone | Quotes a preview of the original (same layer only) | Launch |
| Reactions | Customer, staff | One emoji per person per message; a small allow-list (👍 ❤️ 😂 😮 😢 🙏) **DEFAULT** | Launch |
| Edit | Customer, staff on public messages | Within 15 minutes **DEFAULT** (company range 0–60); shows "Edited"; versions kept (L0) | Launch |
| Unsend | Customer, staff on their own public messages | Within 15 minutes **DEFAULT**; leaves "Message removed"; attachments deleted; notified recipients' cards updated | Launch |
| Offline sending | Customer, staff (app and web) | Outbox with client UUIDs; sends in order on reconnect; "Not sent. Tap to retry." | Launch |
| Attachments | Customer, staff | Images, PDF, DOCX, XLSX; limits in `attachments.md`; scanned before delivery | Launch |
| Camera and photo of a receipt / signboard | Customer | In Veryheard AI: read by `photo_read` (D-083); in a company chat: a normal attachment | Launch |
| Voice input (speech to text) | Customer (AI composer, Dock) | Text lands in the field to check; audio never stored (D-086) | Launch |
| Voice notes | Customer, staff | Q-022 | P2 |
| Link previews | Everyone | Fetched server-side by `safe_fetch`; title, site, description; no hot-linked images **DEFAULT** | Launch |
| Saved replies (macros) | Staff | Variables for names and case numbers; times, dates and amounts always typed by the agent (A08) | Launch (basic), P2 (knowledge-linked) |
| AI reply draft | Staff (Growth plan and up, setting on) | "AI draft · check before sending"; built from L0 and public knowledge only; sent by an agent, or, in *Answer, then review*, by the AI under the conditions of D-147 | M11 |
| AI answer for the company | Customers (company AI agent on) | "Veryheard AI for <company> · AI assistant"; reviewed by an agent (D-146–D-148) | M11 |
| Scheduled send | Staff | Send at a time; cancels if the customer writes first | P2 |

## Reading and following

| Feature | Who | Rules | When |
|---|---|---|---|
| Delivery and read states | Everyone (native) | `sending → sent → delivered → read`; external channels only as reported | Launch |
| Typing indicator | Everyone | "<Company> is typing…" or the agent's first name when the company shows names | Launch |
| Agent presence and collision warning | Staff | "Grace is replying" on the staff layer; prevents double replies | Launch |
| Unread counts and badges | Everyone | From read state by `seq`; Dock Inbox badge = unread chats + cases needing action | Launch |
| Jump to unread, date separators | Everyone | — | Launch |
| Case chips inline | Everyone | Tapping opens the case; customers see the customer label only | Launch |
| Pinned messages | Staff (per conversation) | Up to 5; staff layer only | Launch |
| Mentions | Staff in notes | `@name` notifies; only members who can see the conversation | Launch |
| Search in chats | Customer: own chats (keyword); staff: in scope (keyword + semantic) | Layers respected | Launch |
| Conversation summary | Staff | Pinned AI summary (L1 if any note was used) | M11 |
| Translation | Everyone | Per-viewer translation stored as L3 rows of the same layer; original always one tap away | P2 (M19) |

## Managing conversations

| Feature | Who | Rules | When |
|---|---|---|---|
| Mute, archive | Customer | Per company; mute stops push, not in-app | Launch |
| Block, report | Customer | Block stops new messages both ways; report goes to S04 with optional evidence | Launch |
| Assign, claim, transfer, close, snooze | Staff | Permissions per `docs/features/identity-and-membership/README.md`; reopens on new customer message | Launch |
| Restrict customer | Staff with `contacts.manage` | Company stops a customer from starting new conversations; existing cases continue | Launch |
| Mark spam | Staff | Closes conversation, flags for trust and safety | Launch |
| Create case from messages | Staff (and customer via *Report an issue*) | Selected messages linked; customer sees the case chip | Launch |
| Merge contacts | Staff with `contacts.manage` | Review screen; history kept | Launch |

## Limits (DEFAULT, per `docs/features/trust-and-safety/README.md`)

Customer: 30 messages per minute per conversation, 200 per hour overall; new conversations with companies:
20 per day. Staff: 120 messages per minute per member. Attachments: 10 per message, 50 per hour per customer.
