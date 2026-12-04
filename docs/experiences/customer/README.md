# Customer app (web PWA and Flutter)

Phase 1 builds the web app (PWA) only; the Flutter app follows in M25, Phase 2 (D-176). Screens are shared, so this
spec serves both.

One app on three platforms: web (`apps/customer`), Android and iOS (`apps/mobile`). Same Figma screens, same
API, same copy (D-004, D-043). Phones use the mobile frames; web from 1024 px uses the rail and panes (D-098).
Design principles: calm, conversational, thumb-first (D-089, `docs/design/foundations/principles.md`).

| File | Screens |
|---|---|
| `home-and-veryheard-ai.md` | C14, C15, C22 (scan), the Dock, live cards, past AI chats |
| `inbox-chats-and-cases.md` | C16 Inbox, C30–C36 conversation, C40–C47 cases, C50 notifications, state library |
| `search-and-company-profiles.md` | C11/C21 search, C23–C25 company profile, verified badge, report, web-only pages C90–C92 |
| `sign-in-and-account.md` | C00–C08 entry and sign-in, C60–C62 help and safety, C70–C79 account, privacy and data |

## Information architecture

```
Customer app
The Dock (bottom of Home and Inbox, D-090): [switch place] [type: ask or search] [camera: scan] [mic]
├─ Home (default, D-089) ─ greeting · live cards (D-091) · suggestions ─ Dock → C14 Veryheard AI → match → draft → Send case
│    top: history (past AI chats) · avatar → Account
├─ Inbox (C16) ─ Chats · Cases switch
│    ├─ Chats ─ conversation ─ case chip → Case detail / report an issue / attach / message actions
│    └─ Cases ─ Open | Action needed | Resolved | Closed ─ Case detail ─ provide info / confirm / reopen / rate
│    top: bell → Notifications · avatar → Account
├─ Search (typing in the Dock; C11 results) ─ Company profile ─ Message / Pin / Share / Report
└─ Account (from the avatar) ─ profile · notifications · privacy & data · security · accessibility · safety · account · language · about
Badges: the Dock's Inbox button = unread chats + cases needing the customer's action.
Desktop web: left rail (Home, Inbox, account), list + detail panes, the Dock at the bottom of the main pane.
Staff with a workspace membership: avatar → Switch to → work mode (A30–A34, D-102): Chats · Cases · Tasks.
```

## Behaviour on every platform

- **Signed out**: Home works (Veryheard AI with anonymous limits, D-087), search and company profiles work;
  sign-in appears as a sheet at *Send case*, *Message* or anything that needs an account.
- **Offline**: last data shown with an offline banner; messages queue in the outbox; actions that need the
  network say so and keep the user's input.
- **Deep links**: one URL for web and apps (`docs/contracts/http/README.md` → Deep links); the PWA and apps
  open the same targets.
- **Version gate**: below the minimum version the app shows C08 and blocks (D-060).
- **Work mode**: staff switch from the avatar (`docs/experiences/staff-work-mode/README.md`).
- **No selling**: the apps show no prices or purchase links (D-132).
