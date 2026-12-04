# Channels

Where conversations come from and go to. Pipeline: `docs/architecture/chat-architecture.md` §4 and
`docs/architecture/events-and-jobs.md`.

| Channel | Entry | Identity of the customer | When |
|---|---|---|---|
| Native (app, web) | Company link, QR code (`veryheard.com/c/<handle>?src=<tag>`), search, Veryheard AI handover | Veryheard account | Launch |
| Website widget | `embed.js` on the company's site (allowed domains only) | Guest (anonymous session with Turnstile), upgradable to an account (G05) | Launch (M11) |
| WhatsApp | The company's own WhatsApp Business number (Q-019) | WhatsApp id inside the company's contact record (never linked to a Veryheard account by phone, D-095) | Launch (M11) |
| Email | Company support address forwarding to Veryheard | Email address in the contact record | Phase 2 (M18) |
| API and webhooks | Company systems | — | Phase 2 (M18) |

## Rules

- **Native** (app, web, widget): full features: edits within the window (DEFAULT 15 minutes, customer only),
  reactions, replies to a message, read state, case chips inline.
- **WhatsApp** (official Cloud API, Q-019): agents can reply freely only inside the customer service window
  that Meta defines (currently 24 hours after the customer's last message; check Meta's docs); outside it only
  approved templates. The composer shows the window state; a plain reply outside it fails with
  `CHANNEL_WINDOW_CLOSED`. No edits. Delivery and read states exactly as Meta reports them.
- **Veryheard AI on every channel (D-146–D-149)**: when the company AI agent is on, every inbound message is
  analysed and the AI drafts or answers per the company's mode (`docs/features/veryheard-ai/company-agent.md`).
  On WhatsApp, AI answers go out only inside the customer service window and start with "Veryheard AI for
  <company> (automated):"; templates are only ever chosen and sent by a person; voice notes are transcribed for
  analysis. The AI keeps to the company's business, as Meta's WhatsApp Business policy requires (no
  general-purpose chatbots from 15 January 2026).
- **Email** (Phase 2): threads matched by `Message-ID` / `In-Reply-To`; quoted history trimmed for display, kept
  in the raw copy.
- A customer who later installs the app can add earlier channel history to their account per Q-013.

## Pipeline rules

- Inbound events are stored once (`unique (provider, provider_event_id)`) before processing; a provider event
  received twice creates one message and never a second case.
- Outbound messages carry the provider idempotency key; delivery states come only from the provider.
- Channel credentials live in Vault (D-023); screens show status and last error only.
- A channel can be paused per company (console S07 kill switch per connector).
- The widget only loads on the company's registered domains (`frame-ancestors` and an `Origin` check on
  `/v1/widget/*`); guests get the D-087 limits; the widget never shows other conversations.
