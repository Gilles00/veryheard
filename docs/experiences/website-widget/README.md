# Website widget

A chat launcher companies paste on their own website (`embed.js`), opening a panel served from
`veryheard.com/widget/*`. Rules: `docs/features/channels/README.md`.

Embedded on company websites; same visual language at a smaller scale, with the company's logo in the header and
a quiet "Powered by Veryheard" footer.

- **G01 Launcher**: round button bottom-right with unread dot; optional greeting bubble ("Questions? Chat with
  Fernway").
- **G02 Welcome**: company header with verified badge and hours, welcome message, `Start a chat`. Option `Sign in
  with Veryheard` (keeps history) or continue as guest with an optional name.
- **G03 Chat**: bubbles, attachments, after-hours notice; no reactions or edits in the first version.
- **G04 Case status**: compact tracker and next step when a case exists; "Follow this in the Veryheard app".
- **G05 Keep your history** (D-171: an account means the reply reaches the customer by push and email even if the
  company's staff are offline now or the customer closes the page): continue with Apple, Google or an email code to turn the guest chat into an account (D-094); on desktop, a
  QR code to continue on the phone.
Desktop panel 380 × 640; full-screen on mobile web. No company accent colours (D-063): the company shows through
its logo and name.

## Guest entry and handoff

- The loader checks the page's origin against the company's allowed domains; the panel's
  `frame-ancestors` allows only those domains (D-129).
- A visitor starts as a **guest** (anonymous Supabase session after a Turnstile check); the guest sees only the
  conversation they started (`widget_start_session`).
- Upgrade (G05): *Continue with Apple / Google / email* keeps the same user id; the conversation then appears in
  the customer app's Inbox.
- Guests get D-087 limits; no Veryheard intake in the widget (the widget talks to the company directly) **DEFAULT**.
  When the company AI agent is on, it answers in G03 as "Veryheard AI for <company>" under the company's mode
  (D-146, D-147); "Talk to a person" is always offered.
- The company sees the guest as "Website visitor" until they share their name or upgrade.
- Pre-chat fields are limited to name and an optional email (D-095); no phone field.

## API used

`POST /v1/widget/sessions`, `GET /v1/widget/config/{widget_key}`, then the normal conversation endpoints with the
guest's token. Contract: `docs/contracts/http/paths/widget.yaml`.
