# Layout and platforms

**Customer app (web and Flutter, D-043)**

| Viewport | Layout |
|---|---|
| Phones (< 768px web; all phones in Flutter) | Exactly the Figma mobile frames: the Dock at the bottom of Home and Inbox (D-090), full-width screens, bottom sheets. Check at 360, 393 and 430 wide |
| 768–1023px (web; tablets in Flutter) | The phone layout in a centred 480px column; Flutter tablets may use the desktop pattern later |
| ≥ 1024px (web) | `NavRail` (240px: Home, Inbox, Past AI chats, account) and the Dock centred at the bottom of the main area (720px; `/` focuses it; D-098). Home and the AI chat: one centred 720px column. Inbox: two panes, list (380px, with the Dock in its Inbox state at the bottom) + detail (rest, content max 720px). Chats: list + conversation. Cases: list + case detail. Nothing selected: empty state "Select a chat" / "Select a case" |

Rules from 768px: sheets become centred dialogs (480px), hover states (`gray-50` row background), visible focus
ring (2px `black`, 2px offset). URLs are the same at every size.

**Platform behaviours (visuals never change, D-043)**

| Behaviour | Web | Android | iOS |
|---|---|---|---|
| Back | Browser back + in-app back arrow | System back gesture / button closes sheets first | Edge swipe; back arrow top left |
| Share company profile | Web Share API, else copy link | Android share sheet | iOS share sheet |
| Pick photo / file | File input with camera capture | Photo picker / system file picker | PHPicker / document picker |
| Sign-in | Apple and Google OAuth pages; email code with `autocomplete="one-time-code"` | Google first, then Apple (web flow), then email code; paste the code | System Sign in with Apple sheet first, then Google, then email code (autofill from Mail) |
| Notifications permission | Ask after the first sent message, through the primer (C05) | Android 13+ runtime permission after primer | After primer |
| Haptics | None | Light on send and confirm | Light on send and confirm |
| Date / time pickers | Native inputs styled | Material pickers styled with tokens | Cupertino pickers styled with tokens |
| Install | PWA install prompt (C91); iPhone: "Add to Home Screen" hint for web push | Store | Store |

**Workspace (web, D-099, D-108)**: sidebar 240px with the inbox folders under *Inbox*, collapsible to a 64px icon
rail (*panel-left*); a top bar on every page with search centred (480px, hides on scroll down, returns on scroll
up) and *Ask AI* at the right, which opens a 400px right panel that collapses with *panel-right*; the inbox
is three columns beside it at ≥ 1440px (list 340 | conversation | context 320); at 1024–1439px the context panel
becomes a drawer opened from the conversation header **DEFAULT**; below 1024px one pane at a time with back
navigation. My tasks (A16) is designed for a phone first, for field collaborators.

**Work mode in the Veryheard app (D-102)**: the same phone frames (393) with "Work · <company>" under the status
bar; the work inbox has a Chats · Cases · Tasks switch; anything else opens *Open this on a computer* (A34). On
phones the composer's note label is shortened to "Team only" and keyboard hints are hidden.

## Frames and grids

| Target | Frame | Check also | Grid |
|---|---|---|---|
| Mobile (Flutter + mobile web) | 393 × 852 | 360 × 800 (small Android), 430 × 932 (large iPhone) | 4 columns, 20 margins, 16 gutters |
| Tablet web | 768 × 1024 | — | Phone layout in a 480 column |
| Desktop web | 1440 × 900 | 1024 × 768 | 12 columns, rail 240 + list 380 + detail |
| Widget | Panel 380 × 640; launcher 64 | Mobile web overlay 393 × 852 | — |
| Workspace | 1440 × 900 | 1024 × 768; A16 and work mode A30–A34 at 393 | 12 columns |

Design inside safe areas: iOS top inset and 34pt home indicator; Android status bar and gesture bar. Keep the
primary action of each screen in the bottom third on mobile. Status bars are separate components that can be
hidden; designs ignore them.
