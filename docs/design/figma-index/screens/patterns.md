# Screen inventory: Patterns and screens not designed in Figma (sections 9a–10)

Part of the [screen inventory](../screen-inventory.md): Figma file `Gkx2Mbj290XuGr1Zfgc8J2`; the notes there apply to every page.

## 9a. Search patterns (D-066, amended by D-081 and D-082)
>
> D-081 removed the Discover tab and its rails; the rail bullets below are kept for reference only. Help tiles live on
> Home as quick starts, categories are chips in search results, and "Your companies" logo tiles stay in C11 before typing.

- **Discover is a curated feed of rails**, ordered personal → problem-first → categories → social proof: Your
  companies, What do you need help with?, Browse by category, Most contacted this week, Verified near you. Each
  rail: title, one-line reason, → see all. Horizontal rails show a partly visible last item so scrolling is obvious.
- **Colour comes from company logos**, shown in rounded tiles (`md` radius, 64 px on Discover); interface chrome stays monochrome
  (D-063). Without a logo, initials on `bg/subtle`.
- **Trust signals, never ratings** (D-006): verified badge, "Replies in about 1 h" (only with enough data, Q-015),
  open now, distance. At most one signal line per card, separated by " · ".
- **Search is a mode**: tapping any search field opens C11 with the keyboard; ✕ returns to where the person was.
  One search covers companies, the person's chats and their cases. Before typing: recents + your companies. While
  typing: grouped suggestions, matched letters bold. After submit: scope tabs + chip row.
- **Filters are chips, not forms**: toggles apply instantly; dropdown chips open a small sheet ending in
  "Show N companies". Applied filters are black chips.
- **The Dock floats** (D-090): a glass pill 12 pt from the edges (`glass/bar`), 64 tall: left switch button, field,
  camera, mic (black). It replaced the tab bar.

## 9b. One visual language (D-067)

- **Shape tells you what a thing is.** Circles are people: the customer's own avatar, agents. Rounded squares are
  companies and things: company logos (radius `sm` at 40/48 px, `md` at 72 px, `border/subtle` hairline), icon
  boxes in notifications and search rows (`sm`), help, category and company tiles. Controls (close, send, icon
  buttons) keep their own shape.
- **Two places, one Dock** (D-090, replaces "one tab header"). Home: history (top left), avatar (top right), nothing
  else above the canvas. Inbox: title "Inbox", bell and avatar, then the *Chats · Cases* switch. No search fields and no
  scan icons in headers: both live in the Dock. Inner pages use `AppBar/Back` (Account now opens from the avatar).
- **No user location on screen.** Discover and search never show the person's place: no location chip and no place
  names in headings ("Most contacted this week", "Verified near you · Closest first", the chip "Nearby"). Location
  comes from the device, with permission, and only sorts results. Distances on company cards stay, because they
  describe the company.
- **One size scale (D-080).** Logos and avatars: 48 in lists and cards, 64 in logo tiles (C11 "Your companies"), 72 only in profile
  headers. Icons 24, 20 in dense rows and tiles. Feed and section titles use `body-strong` 16 with a "See all" text
  link (no round arrow buttons, no subtitle lines); in-list group labels use `SectionHeader`. Tiles are at most 56
  tall (help tiles) or 48 (category tiles). Home and Search must look like the same app as Chats and Cases.
- **The same patterns everywhere.** The company profile's "Get help with" uses the same help tiles as Home's quick starts (two
  columns), each opening a new conversation pre-filled with that topic. Reply time is always written
  "Replies in about 1 h"; "Open now" follows it after " · ".

## 9c. Veryheard AI patterns (D-068–D-072)

- **The AI is a thing, not a person**: Veryheard logo in a rounded square, name "Veryheard AI", subtitle "Automated
  assistant", and a disclosure line at the start of every session. No human name, no avatar face, no typing that
  pretends to be a person beyond the dots.
- **One question per message**, with quick replies under it (`FilterChip`, left aligned, wrapping). Typing is always
  allowed.
- **Show, then confirm**: what the AI understood appears as a card the customer accepts or corrects (company match),
  and nothing is sent before the case draft's **Send case**. Sources are written under every company detail
  ("found online, business listing" or "from you").
- **Waiting is a state, not an error**: neutral colours, `UnclaimedBadge`, `JoinTracker`, "Waiting for company".
  Warning colours stay for "Action needed from you".
- **Company side starts on a phone**: the case link arrives by SMS, so A20–A22 are designed at 393 first; the
  customer's details never appear before the claim, and contacts are masked ("+1 206 *** 0177").

## 9d. AI-first patterns (D-081–D-088)

- **AI-first, not AI-only.** Every AI surface keeps a manual way: scan, search, open the chat, *Edit* the draft,
  *Talk to a person*, *Send anyway*. Nothing is sent or changed without the customer's tap (D-072).
- **Home (D-089–D-091)**, read from the bottom up: the Dock; one row of suggestion chips; the live cards (*Needs
  you* · See all); the greeting ("Good morning, Maya" in `display`, one line of context under it). Everything is
  anchored to the bottom like a conversation; the top stays empty except history and the avatar. Typing turns the
  space above the Dock into suggestions (*Ask Veryheard AI* first, then companies); talking shows the words large on
  the canvas. First run signed out: "What went wrong?", one trust line ("Free · No account needed to start · You
  check everything before it's sent"), chips, the Dock with no left button, *Sign in* top right. `AIPrompt`,
  `NeedsYouRow` and the Home `IntentTile` grid are no longer used on Home.
- **AI text inside company and case screens** sits in a `bg/subtle` box headed by sparkles and a caption ("Summary by
  Veryheard AI", "Check by Veryheard AI"). It never looks like a message from the company.
- **Sources everywhere**: "found online", "from you", "from your photo".
- **Voice**: the Listening state replaces the composer; ✓ puts the transcript in the field to edit; ✕ cancels.
- **Photo**: Scan has a Code / Receipt or sign switch (segmented on `bg/subtle`); results list what was read, with its
  source; card numbers masked.
- **Nudges are neutral**: clock icon, bordered card, one action *Send a reminder*; never warning colours (those stay
  for "Action needed from you").
- **Sign-in at Send case** is a sheet over the draft, so the customer sees what they are about to send.

## 10. Not designed in Figma

**Sign-up, sign-in and security (D-164–D-174), drawn 2026-11-28**. Page 20 gained three rows at the top (0a, 0b, 0c;
every older row moved down 4,520 px). Sign-up screens reuse the A00 setup layout (`WS/SetupHeader`, `WS/StepperItem`,
`WS/Field`); sign-in screens reuse the web sign-in card (C02 desktop). Status `draft` = built, awaiting your review.

| ID | Screen | Node | Status |
|---|---|---|---|
| A23 | Sign up: your account (Google, Apple, work email and password; no passkey, D-175) | `447:20631` | draft |
| A23 | Sign up: confirm your email (6-digit code) | `447:20733` | draft |
| A24 | Sign up: your business, address and phone required (D-174) | `447:20829` | draft |
| A25 | Is this your business? (a profile customers created, 3 waiting) | `447:20952` | draft |
| A25 | The business already has an owner | `448:20779` | draft |
| A25 | Confirm it's yours: code to the confirmed phone or a work email | `448:20889` | draft |
| A54 | Two-step: choose a method (email code unavailable for owners) | `448:20992` | draft |
| A54 | Two-step: authenticator app (QR, setup key, code, name) | `448:21106` | draft |
| A54 | Two-step: save your backup codes | `448:21534` | draft |
| A50 | Workspace sign-in | `449:20942` | draft |
| A51 | Forgot password | `449:21016` | draft |
| A51 | Forgot password: check your email (same reply for every email) | `449:21050` | draft |
| A52 | Set a new password (after the two-step check) | `449:21087` | draft |
| A53 | Two-step check | `449:21123` | draft |
| A56 | Can't use your two-step method | `449:21178` | draft |
| A56 | Recover with your email: enter the code (instant, D-173) | `449:21239` | draft |
| A56 | Recover: a sole owner waits 24 hours | `449:21291` | draft |
| A57 | Choose a workspace | `449:21324` | draft |
| A58 | Accept an invitation | `449:21364` | draft |
| A55 | How to get there: the account menu under your name (over the dashboard) | `460:21665` | draft |
| A55 | Your account → Security & sign-in, with the account settings list | `450:21062` | draft |
| A09 | Member detail: two-step status and *Reset two-step sign-in* (drawer) | `450:21493` | draft |
| A15 | *Team & security* with the two-step policy (updated in place) | `217:7613` | draft |
| S00 | Console sign-in (no sign-up) | `453:5734` | draft |
| S00a | Console forgot password | `453:5780` | draft |
| S00b | Console set a new password | `453:5793` | draft |
| C02 | Sign up or sign in, with *Sign in with a passkey* (updated; also C02 email `135:6217`, web `158:893`, W14 `283:890` / `283:907`) | `9:57` | draft |
| C04 | Your name: the only sign-up question (updated, D-174) | `9:171` | draft |
| C06 | Can't sign in, with *I lost my two-step method* (updated) | `27:1157` | draft |
| C09 | Two-step check (customer) | `452:7269` | draft |
| C74 | Security & devices with passkeys, two-step and backup codes (updated) | `33:3069` | draft |
| C74a | Add a passkey | `452:7361` | draft |
| C74b | Set up an authenticator app | `452:7433` | draft |
| C74c | Backup codes | `452:7526` | draft |

Not drawn yet: the A53 step-up dialog over a page, A20–A22 wording (*Sign up and reply*), web (1440) versions of C09 and
C74a–c, and phone-width versions of the workspace sign-in pages.

**Other screens not drawn**:
The A59 row menu (*Check now*, *Replace key*, *Turn off*, *Remove* and its confirmation), the *Can't use some models*
status and the A46 "Using your OpenAI key" chip (D-179): design them in Figma first,
or build them from these components only with Gordon's recorded answer (D-161), following `docs/experiences/bpo/README.md` and
`docs/experiences/platform-console/README.md`, and show screenshots in the PR.
