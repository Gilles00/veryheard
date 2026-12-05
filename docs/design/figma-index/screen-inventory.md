# Screen inventory

Node IDs in the Figma file `Gkx2Mbj290XuGr1Zfgc8J2`.

Sample names below follow the global demo dataset (D-152, `docs/delivery/testing/demo-data.md`). Figma text was
switched to this set on 2026-11-27, except page 90 Archive; leftovers on pages 03, 10 and 11 (rice, rider, Kira Road, a Ugandan phone
number, a no-results example) were replaced on 2026-11-28, and sample logos on page 03 renamed (`Logo/Brightfield Solar`, `Logo/Parcelwise Couriers`, `Logo/Sample · …`).

Page **09 Website** (public site; desktop 1440 wide, mobile 393 wide). Restyled 2026-11-28 to the monochrome brand
without changing the layout (D-163); the full redesign follows in separate steps. Dark bars and the hero sit on
`bg/inverse` with `bg/inverse-subtle` cards, `text/inverse-secondary` text and `border/inverse` lines; text uses the
`web/*` styles (`docs/design/foundations/tokens.md`); photos show in greyscale through an image filter. Every page uses
`Site / Navigation / Desktop` (`276:2`), `Site / Footer / Desktop` (`276:24`) or `Site / Navigation / Mobile` (`276:47`),
in section *Website (page 09, D-063)* `418:1475` on page 03. Mock UI text under 10 px inside illustrations is not styled yet.

| ID | Page | Desktop | Mobile | Status |
|---|---|---|---|---|
| W01 | Home `/` | `277:8` | `281:612` | draft |
| W02 | How it works `/how-it-works` | `277:99` | `281:707` | draft |
| W03 | Veryheard AI `/ai` | `277:176` | `281:741` | draft |
| W04 | For business `/business` | `277:242` | `281:762` | draft |
| W05 | Find a company `/companies` | `279:177` | `281:791` | draft |
| W05a | Company search results `/companies?q=fernway` | `279:251` | `281:824` | draft |
| W06 | Public company profile `/c/fernway` | `279:316` | `281:847` | draft |
| W07 | Company awaiting a claim `/c/quayside` | `279:396` | `281:880` | draft |
| W08 | Help centre `/help` | `279:456` | `281:900` | draft |
| W09 | Help article `/help/follow-a-case` | `279:535` | `281:937` | draft |
| W10 | Trust and privacy `/trust` | `279:598` | `281:963` | draft |
| W11 | Pricing `/pricing` | `279:663` | `281:989` | draft |
| W12 | Start a case `/start` | `280:526` | `281:1018` | draft |
| W13 | Claim information `/business/claim` | `280:598` | `281:1051` | draft |
| W14 | Sign in, customer app handoff | `283:890` | `283:907` | draft |
| W15 | Developers · install the widget `/developers/widget` | `300:777` | `300:874` | draft |
| — | Expanded menu | — | `281:652` | draft |

Motion on page 09: case film master, 24 s (`285:1114`), its six scenes wide and phone (`282:735`–`282:1082`), system
flow, 8 s (`283:820`, mobile `283:926`), atmosphere background loop (`300:918`), production notes (`283:847`, `283:876`),
film plates (`273:3`–`273:5`) and guides for navigation and the route map (`283:735`, `283:770`).

Page **10 Customer – Mobile** (393 × 852). Each screen sits in a section named with its ID. Status: `draft` = built, awaiting your review; `archived` = moved to page 90.
Since 2026-11-24 page 10 holds **current screens only**, in 11 labelled rows that follow the customer's journey left to
right: 1 Start and sign in · 2 Home and the Dock · 3 Veryheard AI, how a chat becomes a case · 4 Veryheard AI, other
states · 5 Company not on Veryheard yet · 6 Inbox · 7 Search, how a search finds a company · 8 Conversation with a
company · 9 Cases · 10 Notifications, account and help · 11 System states. Rows 3 and 7 are journeys: a numbered main
line with arrows and a caption per step, then labelled sub-rows for the alternatives (row 3: other ways the company is
found, other ways the chat opens; row 7: not on Veryheard or nothing found, refine and browse, company profile
details). The table below lists screens by ID, not by row.

| ID | Screen / state | Node | Status |
|---|---|---|---|
| C01 | Welcome — archived on page 90; replaced by C15 first run (D-087) | `9:3` | archived |
| C02 | Sign in — choose a method: Apple, Google, email (D-094) | `9:57` | draft |
| C02 | Sign in — with email (6-digit code) | `135:6217` | draft |
| C03 | Enter code (typing) | `9:112` | draft |
| C04 | Your profile (filled) | `9:171` | draft |
| C07 | Arriving from a company link (signed out) | `9:215` | draft |
| C10 | Chats — archived on page 90; replaced by C16 Inbox · Chats (D-090) | `11:137` | archived |
| C10 | Chats — first-time empty | `13:1158` | draft |
| C22 | Scan a code | `11:296` | draft |
| C23 | Company profile | `11:328` | draft |
| C30 | Conversation — first contact (sharing notice) | `11:437` | draft |
| C30 | Conversation — case in progress | `11:510` | draft |
| C35 | Voice note, recording: hold to record, slide to cancel (P2 sketch, Q-022) | `393:9121` | draft |
| C35 | Voice note sent: playback bubble with waveform and length (P2 sketch) | `393:9197` | draft |
| C31 | Report an issue (sheet) — the form, now reached through *Edit* on the AI draft (D-084) | `13:854` | draft |
| C40 | Cases — archived on page 90; replaced by C16 Inbox · Cases (D-090) | `12:486` | archived |
| C41 | Case detail — in progress | `12:653` | draft |
| C41 | Case detail — action needed | `12:762` | draft |
| C42 | Provide details (photo added) | `12:872` | draft |
| C43 | Is it fixed? (sheet) | `12:925` | draft |
| C44 | Rate your experience | `12:1008` | draft |
| C50 | Notifications | `13:913` | draft |
| C11 | Search — before typing, archived on page 90 (search is in the Dock, D-090) | `47:5119` | archived |
| C11 | Search — typing, archived on page 90; replaced by Home v2 typing (D-090) | `47:5332` | archived |
| C20 | Discover — archived on page 90 (D-081) | `47:5016` | archived |
| C20 | Discover — full scroll, archived on page 90 (D-081) | `47:4349` | archived |
| C11 | Search — Dock tapped, before typing (recent, your companies, browse; D-097) | `144:6271` | draft |
| C11 | Search — typing a company name (grouped suggestions, Ask Veryheard AI last; D-097) | `144:6531` | draft |
| C21 | Search results — query in the Dock, filters above it (D-097) | `47:5500` | draft |
| C21 | Search results — sort sheet | `47:5691` | draft |
| C21 | Search results — no results (Ask Veryheard AI) | `47:5746` | draft |
| C21 | Category results (Solar & energy) | `47:5800` | draft |
| C70 | Account | `13:999` | draft |
| C00 | Splash | `27:1095` | draft |
| C05 | Notifications primer | `27:1111` | draft |
| C06 | Can't sign in | `27:1157` | draft |
| C08 | Update required | `27:1214` | draft |
| C12 | Chat options — action sheet | `28:1222` | draft |
| C12 | Chat options — block confirmation dialog | `28:1311` | draft |
| C12 | Chat options — archived toast with Undo | `28:1351` | draft |
| C13 | Archived chats | `27:1300` | draft |
| C22 | Scan a code — camera access denied | `35:3486` | draft |
| C23 | Company profile — not taking messages | `35:3530` | draft |
| C24 | What "verified" means (sheet) | `29:1806` | draft |
| C25 | Report a company | `29:1905` | draft |
| C25 | Report a company — received | `29:1962` | draft |
| C30 | Conversation — offline, failed and sending | `32:2479` | draft |
| C30 | Conversation — uploading photo | `35:3633` | draft |
| C32 | Attach (sheet) | `29:1994` | draft |
| C33 | Message actions (reactions + menu) | `29:2067` | draft |
| C34 | Media viewer | `29:2150` | draft |
| C36 | Choose messages for a case | `32:2164` | draft |
| C41 | Case detail — closed | `32:2238` | draft |
| C45 | Reopen case (sheet) | `32:2325` | draft |
| C45 | Reopen case — window passed | `32:2379` | draft |
| C46 | Add earlier chats (sheet) | `32:2434` | draft |
| C60 | Help & safety | `33:2612` | draft |
| C61 | Report a problem | `33:2728` | draft |
| C62 | My reports | `33:2786` | draft |
| C71 | Profile | `33:2827` | draft |
| C72 | Notification settings | `33:2890` | draft |
| C73 | Privacy & data | `33:2979` | draft |
| C74 | Security & devices | `33:3069` | draft |
| C75 | Accessibility & display | `34:2914` | draft |
| C76 | Blocked & safety | `34:2981` | draft |
| C77 | Account management | `34:3055` | draft |
| C77 | Account management — delete confirmation | `34:3140` | draft |
| C78 | Language | `34:3179` | draft |
| C79 | About & legal | `34:3216` | draft |
| C99 | States — loading chats | `35:3191` | draft |
| C99 | States — loading cases | `35:3284` | draft |
| C99 | States — load error | `35:3366` | draft |
| C99 | States — session expired | `35:3448` | draft |
| C99 | States — maintenance notice | `35:3693` | draft |
| C14 | Veryheard AI — welcome (disclosure, quick replies) | `64:5823` | draft |
| C14 | Veryheard AI — company found online, not on Veryheard (match card) | `64:5916` | draft |
| C14 | Veryheard AI — no listing found, the customer gives the number (D-075) | `78:6578` | draft |
| C21 | Search results — includes a company not on Veryheard (D-078) | `102:6609` | draft |
| C23 | Company profile — not on Veryheard yet, found in search (*Report a problem to them*) | `102:6816` | draft |
| C14 | Veryheard AI — started from a profile (company already chosen) | `102:6881` | draft |
| C14 | Veryheard AI — company on Veryheard (handover) | `64:6069` | draft |
| C14 | Veryheard AI — details and photos | `67:6010` | draft |
| C14 | Veryheard AI — case summary (Edit / Send case) | `67:6107` | draft |
| C14 | Veryheard AI — case sent, waiting for the company | `67:6212` | draft |
| C30 | Conversation — company not on Veryheard yet | `68:6209` | draft |
| C41 | Case detail — waiting for company | `68:6318` | draft |
| C23 | Company profile — not on Veryheard yet (unclaimed) | `68:6502` | draft |
| C15 | Home v1 — archived on page 90, superseded by v2 (D-089) | `115:6874` | archived |
| C15 | Home v1 first run — archived on page 90 (D-089) | `115:7163` | archived |
| C15 | **Home v2 — idle**: greeting, live cards, suggestions, Dock (D-089–D-091) | `124:6839` | draft |
| C15 | Home v2 — typing in the Dock (Ask Veryheard AI first, then companies) (D-090) | `124:6981` | draft |
| C15 | Home v2 — listening (live words on the canvas, D-092) | `124:7122` | draft |
| C15 | Home v2 — first run, signed out (D-087) | `124:7177` | draft |
| C16 | Inbox — Chats (D-090) | `124:7227` | draft |
| C16 | Inbox — Cases (D-090) | `124:7294` | draft |
| C11 | Search — typing a sentence, archived on page 90; replaced by Home v2 typing (D-090) | `117:7150` | archived |
| C22 | Scan — receipt or signboard (D-083) | `117:7243` | draft |
| C14 | Veryheard AI — read from your photo (D-083) | `117:7279` | draft |
| C14 | Veryheard AI — voice input, listening (D-086) | `117:7313` | draft |
| C14 | Veryheard AI — sign in to send (sheet; D-087) | `117:7382` | draft |
| C14 | Veryheard AI — customer rejects the match (alternatives, *None of these*) | `112:6691` | draft |
| C14 | Veryheard AI — call result: number belongs to another business | `112:6753` | draft |
| C14 | Veryheard AI — talk to a person (Veryheard support joins) | `112:6811` | draft |
| C14 | Veryheard AI — refusal (asked to look up a private person) | `112:6873` | draft |
| C14 | Veryheard AI — unavailable (message kept, other ways shown) | `112:6933` | draft |
| C31 | Report an issue — AI draft from the chat (D-084) | `118:7488` | draft |
| C41 | Case detail — companion summary and nudge with *Send a reminder* (D-085, D-088) | `118:7578` | draft |
| C47 | Ask about this case (sheet; D-085) | `118:7706` | draft |
| C42 | Provide details — check before sending (D-085) | `118:7816` | draft |

Since D-081 (2026-11-24) Chats lists company conversations only: the pinned **Veryheard AI** row was removed from
every Chats frame, and the AI starts from Home (C15). Every `SearchField` reads "Ask or search" (D-082). C40 case cards
show the AI summary line, hidden when the status line already says the same thing (D-085). Since D-090 the tab bar is gone: C10 and C40 frames carry the Dock (Inbox state) and the title "Inbox" (their search fields and scan icons are hidden), C70 opens from the avatar with a back arrow, and every Veryheard AI frame (C14, C47) uses the Dock in its Chat state.

Page **11 Customer – Web** (desktop 1440 × 900, D-098). Rows: 1 signed in, 2 signed out, 3 account and settings, 4 search, 5 sheets as dialogs and the 1024 px check, 6 on phones in the browser (C91).

| ID | Screen / state | Node | Status |
|---|---|---|---|
| C15 | Home / desktop (rail, live cards two across, centred Dock) | `157:3` | draft |
| C14 | Veryheard AI / desktop (chat in a 720 px column) | `157:158` | draft |
| C16 + C30 | Inbox · Chats with a conversation open / desktop | `157:245` | draft |
| C16 + C41 | Inbox · Cases with a case open (companion, reminder) / desktop | `157:547` | draft |
| C90 | Public company page / desktop, signed out (profile + "Follow your case on your phone") | `158:806` | draft |
| C02 | Sign in / desktop (440 px card: Apple, Google, email) | `158:893` | draft |
| C70 + C72 | Account list with Notifications open: push and email per category, quiet hours, muted companies / desktop | `390:933` | draft |
| C70 + C73 | Privacy & data: what each company sees, consent history, profile visibility, download, delete / desktop | `390:1390` | draft |
| C77 | Delete your account as a centred dialog (30-day grace, companies keep their records, sign in again) / desktop | `390:1800` | draft |
| C21 | Search results for "delivery": scope tabs, company rows incl. one not on Veryheard, filter chips above the Dock / desktop | `391:1423` | draft |
| C21 | Search with no results: *Ask Veryheard AI* / desktop | `391:1720` | draft |
| C24 | What "verified" means as a centred 480 px dialog over C90 (sheets become dialogs from 768 px) | `391:1875` | draft |
| C16 + C30 | Inbox · Chats at 1024 × 768 | `391:1978` | draft |
| C91 | Open in the app banner on a phone (mobile web, C90) | `393:2023` | draft |
| C91 | Install Veryheard sheet (Android, Chrome) | `393:2099` | draft |
| C91 | Add to Home Screen sheet for notifications (iPhone, Safari) | `393:2210` | draft |

Prototype on page 11: *F11 Desktop web from a shared link* (C90 → sign in → Inbox · Chats), *F18 Desktop Home and Inbox*
(rail, Chats ⇄ Cases, Dock → AI chat). Component: `NavRail` `156:708` (Active Home / Inbox / None).

Page **12 Widget** (website widget, D-063, D-094, D-129): one labelled row. The launcher sits on a placeholder company site at 1440 × 900; panels are
380 × 640 with the `shadow/raised` effect; mobile web is full screen at 393 × 852. Components: `Widget/Launcher` (`384:7979`, Unread False / True),
`Widget/Greeting` (`384:7980`, Text, Close exposed) and `Widget/Footer` (`384:7987`) in section *Website widget* `384:7971` on page 03; the rest
reuses the app's ChatHeader, MessageBubble, Composer, Banner, ProgressTracker, StatusPill, Input and Button.

| ID | Screen / state | Node | Status |
|---|---|---|---|
| G01 | Launcher with unread dot and greeting bubble on fernway.test (placeholder company site) | `385:5` | draft |
| G02 | Welcome: logo, name, verified, hours, welcome message, optional name, *Start a chat*, *Sign in with Veryheard* | `385:41` | draft |
| G03 | Chat: "Veryheard AI for Fernway Market" answers with the AI assistant label; *Talk to a person* always offered | `385:132` | draft |
| G03 | Chat after hours: the fixed hand-off message, closed notice, optional email for the reply | `386:145` | draft |
| G03 | Chat on mobile web, full screen (393 × 852) | `386:408` | draft |
| G04 | Case status: compact tracker, next step, *Follow this in the Veryheard app* | `386:231` | draft |
| G05 | Keep your history: Apple, Google or an email code (D-094), QR code to continue on the phone, *Not now* | `386:333` | draft |

Page **25 Platform console** (operator console, desktop 1440 × 900; D-161 drawn 2026-11-28): the M13 MVP subset plus S14, then every console page, the S13 tabs, S05 (Phase 3) and the dialogs behind each button. Components in section
*Platform console* `394:1383` on page 03: `Console/Sidebar` (`394:2595`, one Active variant per page), `Console/NavItem` (`394:1394`, State Default / Active;
Label, Icon), `Console/TopBar` (`394:2596`, environment exposed, search, alerts). Everything else reuses the workspace set (WS/PageHeader, WS/TableCell,
WS/KpiCard, WS/SettingRow, WS/CheckRow, WS/ListItem, WS/Note).

| ID | Screen / state | Node | Status |
|---|---|---|---|
| S01 | Dashboard: network counts and aggregates, queues for platform staff | `395:6` | draft |
| S02 | Organisations: registry with plan, verification, market and status | `395:402` | draft |
| S03 | Verification centre: request queue, evidence checks, reviewer notes; *Approve* waits for the premises video | `396:915` | draft |
| S04 | Consumer safety: reports and patterns; reading a message needs a support-access grant | `396:1218` | draft |
| S06 | Subscriptions & billing without payments: plan versions and seats in use | `398:1371` | draft |
| S11 | Audit & access: break-glass request, hash-chain check, platform audit log (solo-founder self-approval flagged) | `398:1707` | draft |
| S12 | Product configuration: feature flags and kill switches, minimum app versions | `398:2034` | draft |
| S14 | Claims & unclaimed profiles: a frozen second claim, unclaimed profiles (case counts only) | `395:746` | draft |
| S07 | Usage & integrations: KPIs, integrations health, dead-letter queue, AI and voice by route, fair use (company tokens never shown) | `467:2189` | draft |
| S09 | Incidents & operations: SLO KPIs, an open Sev 2 incident with actions, components, timeline, on call, roll back, maintenance | `467:2844` | draft |
| S08 | Analytics: KPIs, company funnel, cohorts, resolution outcomes, markets (aggregates only, groups under 10 hidden) | `468:2880` | draft |
| S10 | Data governance: privacy requests, deletion and export jobs, retention, processors and DPAs, breach register, legal holds | `468:3507` | draft |
| S13 | Settings · Security & access: platform staff sign-in, break-glass, solo-founder rule, platform staff, secrets and rotation | `470:3543` | draft |
| S13 | Settings · Registration: customer and company sign-up rules (D-170–D-175) | `470:4141` | draft |
| S13 | Settings · AI governance: routes per capability with evals, budgets and switches; rules for every route | `470:4575` | draft |
| S13 | Settings · Markets & localisation: currencies, tax, emergency numbers, outreach switches and legal sign-off per market | `470:5071` | draft |
| S02 | Organisation detail (drawer): metadata only, change status, support access | `471:4558` | draft |
| S02 | Create an organisation and invite its owner (dialog; pilots and enterprise) | `471:4696` | draft |
| S11 | Request break-glass access (dialog) | `471:4814` | draft |
| S13 | Settings · Platform identity: operator, brand, legal documents and their versions | `480:5228` | draft |
| S13 | Settings · Verification standard: evidence per company type, review rules, badge policy | `480:5679` | draft |
| S13 | Settings · Milestones & templates: standard milestone words (D-104), a requested milestone, industry templates | `480:6157` | draft |
| S13 | Settings · Plans & entitlements: plan versions, trial and limits (plans-and-seats.md) | `481:5864` | draft |
| S13 | Settings · Payments & tax: Stripe mode (D-140), webhooks, reconciliation, tax by market, receipts | `481:6355` | draft |
| S13 | Settings · Service operations: maintenance windows, incident severities, availability | `481:6807` | draft |
| S13 | Settings · Provider connections: the services Veryheard runs on, health and vendor reviews | `481:7248` | draft |
| S13 | Settings · Trust & moderation: report categories, spam thresholds, enforcement | `482:6691` | draft |
| S13 | Settings · Privacy & retention: retention ranges, deletion and backups, transfers and holds | `482:7130` | draft |
| S13 | Settings · Developer platform: API versions, rate limits, webhooks and sandbox | `482:7558` | draft |
| S13 | Settings · Feature management: rollout rules, kill switches, retirement calendar | `483:7307` | draft |
| S13 | Settings · Audit & compliance: audit trail, access reviews, vendor reviews | `483:7746` | draft |
| S13 | Settings · Maps: Google Maps keys, budgets and usage | `483:8206` | draft |
| S01 | Notifications panel (bell) | `493:16948` | draft |
| S01 | Search results under the top bar (metadata only) | `493:17038` | draft |
| S01 | Account menu (from your name): Your account, Security & sign-in, Notifications, Sign out | `493:17345` | draft |
| S15 | Your account › Security & sign-in (the A55 page in the console; email codes not allowed, D-164) | `493:17716` | draft |
| — | No access: a page the member's roles don't allow, reached from a link | `493:17386` | draft |
| S02 | Quarantine an organisation (dialog) | `489:14809` | draft |
| S02 | Suspend an organisation (dialog, second approver) | `489:15029` | draft |
| S02 | Request remediation (dialog over the drawer) | `489:15258` | draft |
| S03 | Request changes (dialog) | `494:18096` | draft |
| S03 | Reject a verification request (dialog) | `494:18292` | draft |
| S04 | Decide on a report (dialog) | `494:18479` | draft |
| S05 | BPO providers (Phase 3): list with KYB, attestations and risk alerts | `491:15915` | draft |
| S05 | Provider detail (drawer, Phase 3) | `491:16498` | draft |
| S05 | Approve a provider (dialog, Phase 3) | `491:16646` | draft |
| S05 | Revoke a provider (dialog, Phase 3) | `491:16770` | draft |
| S06 | Issue a credit or refund (dialog) | `494:19429` | draft |
| S07 | Pause a failing connector (dialog) | `485:7932` | draft |
| S07 | Retry dead letters (dialog) | `485:8115` | draft |
| S07 | Discard a dead letter (dialog) | `485:8290` | draft |
| S07 | Rotate platform credentials (dialog) | `485:8457` | draft |
| S07 | Set a fair-use cap (dialog) | `485:8634` | draft |
| S08 | Export aggregates (dialog) | `485:8816` | draft |
| S09 | Post a status update (dialog, second person approves) | `486:9743` | draft |
| S09 | Turn off WhatsApp sends (kill switch dialog) | `486:9933` | draft |
| S09 | Roll back a release (dialog, needs approval) | `486:10110` | draft |
| S09 | Resolve an incident (dialog) | `486:10287` | draft |
| S09 | Schedule maintenance (dialog) | `486:10465` | draft |
| S10 | New privacy request (dialog) | `487:11205` | draft |
| S10 | Privacy request detail (drawer) | `487:11398` | draft |
| S10 | Record a breach (dialog) | `487:11621` | draft |
| S10 | Add a legal hold (dialog) | `487:11815` | draft |
| S10 | Edit a retention range (dialog) | `487:12007` | draft |
| S11 | Approve break-glass with a fresh two-step check (dialog) | `489:15525` | draft |
| S11 | Deny a break-glass request (dialog) | `489:15755` | draft |
| S12 | Flag editor with staged rollout (drawer) | `494:18899` | draft |
| S12 | New feature flag (dialog) | `494:19187` | draft |
| S13 | Rotate a secret (dialog, Security & access) | `488:12753` | draft |
| S13 | Start an access review (dialog, Audit & compliance) | `488:12909` | draft |
| S13 | Add an AI route (dialog, AI governance) | `488:13069` | draft |
| S13 | Add a market (dialog, Markets & localisation) | `488:13228` | draft |
| S13 | Publish a new legal version (dialog, Platform identity) | `488:13403` | draft |
| S13 | New plan version (dialog, Plans & entitlements) | `488:13540` | draft |
| S13 | Switch payments to live (dialog, Payments & tax) | `488:13690` | draft |
| S13 | Add a connection (dialog, Provider connections) | `488:13820` | draft |
| S14 | Decide a frozen claim (dialog) | `494:18693` | draft |

`Console/Sidebar` gained the states Usage & integrations, Analytics, Incidents & operations, Data governance, BPO providers
and **Your account** (`492:17067`: no item highlighted, the name at the bottom shaded, as in the workspace) on 2026-11-28.
Layout of page 25 (regrouped 2026-11-28): one section per sidebar area, stacked top to bottom in sidebar order —
1 Sign in · 2 Dashboard, top bar and your account · 3 Organisations · 4 Claims & unclaimed profiles · 5 Verification &
trust · 6 Consumer safety · 7 BPO providers (Phase 3) · 8 Subscriptions & billing · 9 Usage & integrations · 10 Analytics ·
11 Incidents & operations · 12 Data governance · 13 Audit & access · 14 Product configuration · 15a–c Settings (tabs in
the order of the Settings list, each followed by its dialogs). Each row reads left to right with arrows: the page, then
the drawers and dialogs it opens in click order; screens are numbered by row and step (3.4 = Organisations, step 4).
Every dialog and drawer sits over the screen it opens from, behind `System/Scrim`, with a `Toast` under
the frame showing what the person sees after confirming. Figures in the settings tabs and dialogs (limits, retention
periods, rate limits, budgets, provider names other than those in decisions) are sample values for review, not decisions;
a value becomes a rule only through a D-entry. S07's table columns were widened so error text no longer wraps letter by letter.

Page **26 BPO workspace (Phase 3)** (desktop 1440 × 900; drawn 2026-11-29, built in M20–M23). Spec:
`docs/experiences/bpo/README.md`. Six rows, top to bottom; each row reads left to right in click order with arrows,
screens numbered by row and step. Sample provider: Harborline Support Services (Halifax, Canada) with clients Fernway
Market (blue band), Brightfield Solar (green), Okanagan Orchard Growers (orange) and Parcelwise Couriers (yellow).
Components in section *BPO workspace (Phase 3)* `499:7531` on page 03: `BPO/Sidebar` (`499:10321`, one Active variant
per BPO page plus *Your account*; provider org switcher at the top) and `BPO/ClientContextBar` (`499:10394`, Band =
Blue / Green / Orange / Yellow; client name, grant details, *Switch client*; D-030). Band colours use the primitive
colour variables (blue, green, orange, yellow), never the client's brand colour. Provider pages reuse `WS/TopBar`,
`WS/PageHeader` and the rest of the workspace set; B03 and B04 are the A02 and A03 layouts inside a client context.

| ID | Screen / state | Node | Status |
|---|---|---|---|
| A15 | 1.1 Settings · BPO delegation tab (company side) | `503:1262` | draft |
| A10 | 1.2 BPO partners: grants, partner agents, partner QA (company side) | `503:1685` | draft |
| A10 | 1.3 New grant (drawer): queues, channels, case types, actions, dates, contacts | `503:2297` | draft |
| A10 | 1.4 Grant detail (drawer): scope, allocated agents, quality, *Revoke now* | `503:2579` | draft |
| A10 | 1.5 Revoke a grant (dialog): open cases to the fallback queue | `503:2832` | draft |
| B02 | 2.1 Client workspaces with a new grant offered | `504:2652` | draft |
| B02 | 2.2 Accept a grant and allocate agents (dialog) | `504:3297` | draft |
| B02 | 2.3 Give back a grant (dialog) | `504:3530` | draft |
| B01 | 3.1 Portfolio dashboard (totals per client only) | `505:4009` | draft |
| B02 | 3.2 Client switcher | `505:4525` | draft |
| B03 | 3.3 Shared inbox inside Fernway Market (client context bar) | `505:4609` | draft |
| B02 | 3.4 Switch client with an unsent draft (dialog; the draft is discarded) | `505:5384` | draft |
| B04 | 3.5 Case workbench (delegated case) | `505:5602` | draft |
| B04 | 3.6 Hand a case back to the client (`transfer_case_to_client`, dialog) | `505:6206` | draft |
| B05 | 4.1 Workforce, shifts and skills | `506:4850` | draft |
| B05 | 4.2 Allocate an agent to a client (dialog) | `506:5561` | draft |
| B06 | 4.3 SLA command centre (client policies read-only) | `506:5689` | draft |
| B06 | 4.4 Rebalance agents between clients (dialog) | `506:6408` | draft |
| B06 | 4.5 Escalate to a client (dialog) | `506:6558` | draft |
| B07 | 5.1 QA & coaching | `507:6185` | draft |
| B07 | 5.2 Review a conversation (scorecard drawer, inside Parcelwise) | `507:7784` | draft |
| B08 | 5.3 Knowledge & training (inside Fernway; client-owned material) | `507:7879` | draft |
| B08 | 5.4 Assign training (dialog) | `507:8481` | draft |
| B09 | 6.1 Reporting & contracts, service credits | `508:7092` | draft |
| B09 | 6.2 Send the monthly report (dialog) | `508:7734` | draft |
| B10 | 6.3 Provider settings · Security & attestation, provider roles | `508:7852` | draft |

Still open for Phase 2 (bpo README §5): which party pays by default, provider discovery, the minimum attestation and
whether QA reviewers may be client staff. The screens show one possible answer for each; none is a decision.

Page **20 Workspace** (company side; desktop 1440 × 900; claim, My tasks and work mode in the app at 393 × 852),
thirteen labelled rows in the order a company meets it (row 13 is the 1024 px check) (D-099, D-102, D-103, D-104, D-106, D-153, D-160). Sample companies: Quayside Hardware
(new; rows 1–2) and Fernway Market (in use; rows 4–13; row 3 mixes both).

| Row | ID | Screen / state | Node | Status |
|---|---|---|---|---|
| 1 Get in | A20 | Case link — claim landing | `70:3` | draft |
| 1 | A21 | Claim — choose how to confirm (text or work email) | `186:2013` | draft |
| 1 | A21 | Claim — code and role | `70:81` | draft |
| 1 | A22 | Claim — you're in | `70:149` | draft |
| 2 Set up | A01 | Dashboard, first day: setup checklist and the customers already waiting | `172:1825` | draft |
| 2 | A00 | Setup step 1: company details (display name, country, time zone, currency, legal name), prefilled from the claim | `388:15800` | draft |
| 2 | A00 | Setup step 2: public profile (logo, link, description, opening hours) | `388:15925` | draft |
| 2 | A00 | Setup step 3: invite teammates (work email and role; invitations go out at *Finish setup*) | `388:16076` | draft |
| 2 | A00 | Setup step 4: case types (suggested for the industry) and service targets and hours | `388:16241` | draft |
| 2 | A00 | Setup step 5: your link, QR code and website chat | `175:1873` | draft |
| 2 | A00b | QR poster, A4 (595 × 842) | `175:1974` | draft |
| 2 | A00b | Counter card, A6 (298 × 420) | `175:2006` | draft |
| 2 | A00 | Finish setup → Setup is done (dialog) | `215:4226` | draft |
| 2 | A00 | Finish setup → One thing left (dialog) | `215:4365` | draft |
| 3 Ask AI | A40 | Set up with AI: describe your business | `223:7344` | draft |
| 3 | A41 | Set up with AI: suggested setup to review | `223:7401` | draft |
| 3 | A42 | Ask AI panel open (docked right, collapses with *panel-right*): change a workflow draft; stage cards wrap at a uniform 208 × 196; frame 1440 × 1145 so the whole page shows (the page scrolls) | `223:7495` | draft |
| 3 | A43 | Ask AI panel open: change opening hours | `223:7665` | draft |
| 4 Agent | A02 | Inbox: reply with an AI draft, AI summary pinned | `169:141` | draft |
| 4 | A02 | Inbox: internal note mode | `170:566` | draft |
| 4 | A02 | Create a case from the chat (AI-filled dialog) | `170:956` | draft |
| 4 | A03 | Case detail (agent) | `170:1096` | draft |
| 4 | A03 | Cases list with saved views | `201:2351` | draft |
| 4 | A07 | Customers: contacts and what each one shares | `201:2704` | draft |
| 4 | A02 | Inbox with the sidebar collapsed to icons (D-108) | `232:9712` | draft |
| 4 | A03 | Cases list scrolled down: search hidden, Ask AI stays (D-108) | `232:9788` | draft |
| 5 Supervisor | A01 | Dashboard: KPIs with definition, comparison and sample size; cases near or past their target | `172:1464` | draft |
| 5 | A12 | Analytics & quality | `203:4844` | draft |
| 5 | A04 | Queues & assignment: queues, routing rules, agents now | `202:2826` | draft |
| 5 | A04 | New queue (dialog) | `215:4460` | draft |
| 5 | A04 | Add a routing rule (dialog) | `215:4667` | draft |
| 5 | A04 | Why did this go here? (drawer) | `215:4894` | draft |
| 6 Phone | A30 | Work mode: switch from Personal to work (sheet) | `196:1980` | draft |
| 6 | A31 | Work mode: inbox, chats (Chats · Cases · Tasks) | `196:2046` | draft |
| 6 | A32 | Work mode: chat with an internal note | `196:2176` | draft |
| 6 | A33 | Work mode: case | `196:2263` | draft |
| 6 | A16 | Work mode: tasks (collaborators see only this) | `175:2035` | draft |
| 6 | A16 | Work mode: task detail, with *I can't do it* | `175:2117` | draft |
| 6 | A34 | Work mode: open this on a computer (sheet) | `196:2358` | draft |
| 7 Admin: work | A05 | Workflows: version 4 (draft) stage editor; customers see standard words (D-104) | `202:3126` | draft |
| 7 | A05 | Test on a sandbox case | `216:5104` | draft |
| 7 | A05 | Publish version 4 (dialog) | `216:5409` | draft |
| 7 | A06 | SLAs & escalations: policies and matrix with a contradiction warning | `202:3351` | draft |
| 7 | A06 | New policy (drawer) | `216:5553` | draft |
| 7 | A08 | Knowledge & macros | `203:4379` | draft |
| 7 | A08 | New macro (drawer) | `216:5762` | draft |
| 8 Admin: company | A09 | Team & access: members, roles, seats, two-step sign-in, web or app | `201:2982` | draft |
| 8 | A11 | Channels | `203:4623` | draft |
| 8 | A13 | Public profile and verification (D-101) | `205:4210` | draft |
| 8 | A14 | Billing & usage | `205:4463` | draft |
| 9 Settings | A15 | General & legal | `217:6609` | draft |
| 9 | A15 | Branches & areas | `217:6850` | draft |
| 9 | A15 | Support operations | `217:7095` | draft |
| 9 | A15 | Workflows & approvals | `217:7389` | draft |
| 9 | A15 | Inbox & communication | `205:4670` | draft |
| 9 | A15 | Team & security | `217:7613` | draft |
| 10 Settings | A15 | Notifications | `218:7573` | draft |
| 10 | A15 | Privacy & data | `218:7873` | draft |
| 10 | A15 | Branding | `218:8135` | draft |
| 10 | A15 | Audit & compliance | `218:8346` | draft |
| 11 AI agents | A46 | AI agents: the AI team roster (Front desk, Deliveries, Returns back to *Approve first*, Night cover draft, Copilot, built-in message analysis) and how a conversation moves; 1440 × 945 | `343:10668` | draft |
| 11 | A47 | New AI agent (dialog): pick a role (three talk to customers; Copilot, Case assistant, Knowledge curator and QA reviewer work with the team, D-160), name the job, *Describe it* for Veryheard AI to draft | `344:10907` | draft |
| 11 | A48 | AI agent *Returns*, Job tab: what it helps with, tone and note, *Never*, *Hand off when*, 612 of 2,000 characters checked on save; Test panel; 1440 × 1187 | `366:12480` | draft |
| 11 | A48 | AI agent *Returns*, Knowledge tab: collections it may search (internal greyed), standard sources, coverage; Test panel with answer, sources and scores, checks, decision; 1440 × 1187 (page scrolls) | `345:11212` | draft |
| 11 | A48 | AI agent *Returns*, Tools tab: read-only tool catalogue, hand off to people (always on), *Can pass to*, per-answer limits; Test panel showing a tool-using turn; 1440 × 1151 | `346:11473` | draft |
| 11 | A48 | AI agent *Returns*, Where it works tab: entrance or queues (one customer-facing agent per queue), channels with email *Later*, hours, where hand-offs go, the never-owns-a-case note; 1440 × 1565 (page scrolls) | `372:12741` | draft |
| 11 | A48 | AI agent *Returns*, Review & autonomy tab: mode within the policy with the auto-pause (9 of its last 50 answers, 18 %), threshold over the 0.80 floor, the company's *always a person* topics plus its own, reviewers, auto-pause; 1440 × 1547 | `373:13077` | draft |
| 11 | A48 | AI agent *Returns*, Tests tab: tests with expectations and last run, a suggested test to keep, *Publish v4* panel blocked by one failing test; 1440 × 1057 | `347:11742` | draft |
| 11 | A48 | AI agent *Returns*, Performance tab: the `ai-agents.md` §10 metrics as eight KPI tiles, hand-offs and passes by reason, knowledge gaps by topic, versions with who published and what changed; 1440 × 1469 | `374:13394` | draft |
| 11 | A44 | Settings → AI policy: the ceiling for every agent (switches, *always a person* topics, confidence floor, review target, auto-pause, monthly limit, and *When credits run out* with *Manage in AI providers*, D-179); 1440 × 1046 | `348:11977` | draft |
| 11 | A49 | Why did the AI say this? (drawer over the inbox): agent and version, analysis, look-ups, sources, checks, decision, *Add a test* | `349:12226` | draft |
| 11 | A59 | Settings → AI providers (D-179): credits this month, *When to use your providers*, monthly limit, *Your providers* (Anthropic first, OpenAI second, keys shown as ••••3f9a) with the row menu, *What each task uses* now and when credits run out; `WS/SettingsNav` gains *AI providers*; 1440 × 1572 | `475:24086` | draft |
| 11 | A59 | *Add an AI provider* (dialog): Anthropic and OpenAI already added, Google Gemini selected, Mistral *Coming soon*, the key pasted and hidden, optional name, the agreement tick, "no customer data is sent" | `477:22403` | draft |
| 11 | A59 | *Add an AI provider*: checking the key (*Checking with Google…*, disabled) | `477:23368` | draft |
| 11 | A59 | *Add an AI provider*: key not accepted, nothing saved (error on the field, *Check again*) | `477:23672` | draft |
| 11 | A59 | AI providers when credits are used up: the AI runs on the Anthropic key, OpenAI *Not accepted*, the one-provider warning, the answer check drafting for a person; 1440 × 1650 | `477:24315` | draft |
| 11 | A59 | AI providers, none yet (empty state): credits card and *Add provider*; 1440 × 1016 | `477:24728` | draft |
| 12 AI at work | A45 | AI review: an answer Front desk sent on its own, open with `WS/ReviewBar` (Review): approve, correct, flag, *Why?*; list of `WS/ReviewRow` with agent filter and bulk approve; the sidebar's *AI review* folder (`WS/Sidebar` Active=AI review) | `377:13794` | draft |
| 12 | A45 | AI review: Front desk passed the conversation to Returns (staff-only line); Returns' draft waits in the composer with `WS/ReviewBar` (Approve first) and the WhatsApp window closing | `378:14311` | draft |
| 12 | A45 | AI review → *Knowledge gaps* (supervisors): hand-offs with reason "not in knowledge" by topic (`WS/ListItem`), what customers asked, the Knowledge curator's draft, *Write an article* | `381:14706` | draft |
| 12 | A03 | Case detail with the Case assistant's possible duplicate (`WS/Suggestion`: merge, link as related, dismiss) and suggested related cases; 1440 × 1078 | `381:15910` | draft |
| 12 | A08 | Knowledge → Collections: audience, articles and what may be answered on its own, which AI agents use each; the Knowledge curator's weekly review; table built from `WS/TableCell` | `382:15962` | draft |
| 12 | A12 | Analytics & quality → Quality: QA checklist, results by queue / channel / case type / AI agent (never by person), recent findings, a finding to confirm or dispute; 1440 × 1406 | `383:15463` | draft |
| 13 1024 px | A02 | Inbox at 1024 × 768: sidebar, list and conversation; the context panel is closed | `388:16417` | draft |
| 13 | A02 | Inbox at 1024 × 768: the context panel open as a drawer over the conversation (DEFAULT) | `388:16841` | draft |
| 13 | A03 | Case detail at 1024 × 768 with the sidebar collapsed to `WS/SidebarRail`; the clocks row wraps | `388:17265` | draft |

A15 *AI & automation* (`218:7336`) moved to page 90 Archive on 2026-11-28: A44 *AI policy* (row 11) replaces it (D-157).

Every workspace screen uses the global demo dataset (D-152, `docs/delivery/testing/demo-data.md`; cleaned 2026-11-28): Fernway Market in Seattle (Ballard, Capitol Hill, Queen Anne; Ruth Novak, Grace Kim, Daniel Moreno and team; `@fernway.test`; +1 206 555 0142) and Quayside Hardware in Dublin (Declan Byrne; Ringsend, Phibsborough; EUR). The workspace components' default texts follow the same dataset, and the settings nav reads *AI policy*.

A00 steps 1–4 are drawn in step 5's layout (row 2, 2026-11-28). Every AI part of the workspace (`WS/AIBox`, the composer's AI draft mode, the AI-filled case fields)
must be removable without breaking a screen: it ships with M11 behind the company's AI agent switch (D-150).
AI agents (D-153–D-159) are row 11; A04 *Queues & assignment* (`202:2826`) shows each queue's AI agent under Members and lists AI agents in *People and AI agents now*; the sidebar has *AI agents* under Manage. Row 12 shows the AI agents at work in the inbox, cases, knowledge and quality (A45, A03, A08, A12, D-160), including the A02 states for an AI answer with the review bar and a pass between agents. The task checklist and *I can't do it* wait
for Q-031.

Mobile P0 and P1 screens are all drafted, plus Veryheard AI (C14) with its waiting, fallback and AI-first states. Desktop web started on page 11 (D-098, table below). All customer screens in the experience docs are now drafted, including C35 (P2 sketch) and the web layouts (page 11 rows 3–6). The whole workspace (A10 BPO partners is on page 26 with the BPO workspace),
and work mode in the app (A30–A34), are drafted on page 20 (D-103).

**Prototype** (page 10), ten flow starts: *F0 Install and sign in* (C00 → C15 first run → …), *F1 QR first visit* (C22 → C07 → … → C44 → C40), *F3 Action needed* (C10 → C41 → C42 → C40), *F6 Home: talk, type or scan* (Home v2 → Dock field → typing → Ask Veryheard AI → C14 match; mic → listening → ✓ → C14; camera → C22 receipt; live card *Add photo* → C42, *Reply* → C30; Dock Inbox → C16 Chats ⇄ Cases → Veryheard AI back to Home; avatar → C70), *F7 Report a fake company* (C23 → C24 → C25 → received), *F8 Settings and delete account* (C70 → each settings page; C73 → C77 → confirmation), *F12 Veryheard AI:
company not on Veryheard* (C14 welcome → match → details → summary → sent → C41 / C30 waiting → C23 unclaimed), *F14
Find a company not on Veryheard in search* (C21 → C23 from search → C14 started from a profile → details), *F15 Try before sign-in: scan a receipt* (C15 first run → C22 receipt → C14 read from your photo → details → summary → sign-in sheet → case sent), *F16 Case companion and reminder* (C41 companion → C47 Ask about this case). F12 also branches: *No, it's another business* → rejects the match → *None of these* → no listing found; AI unavailable → *Talk to a person* → support handover. Page
20, five flow starts: *F13 Claim a business from a case link* (A20 → A21 choose → A21 code and role → A22 you're in → A01 first day); *W1 First day* (A01 first day →
*Get poster* → A00 step 5 → A4 / A6 → *Finish setup* → A01 → *Open inbox* → A02 → more → create case → A03);
*W2 Internal note, then reply* (A02 → *Internal note* → *Add note* → A02); *W3 Supervisor* (A01 → *Reassign* on
FWM-1042 → A03); *W4 Field task* (A16 → task → *Mark done* → A16); *W5 Work in the Veryheard app* (A30 → A31 → A32 → A33;
A31 *Tasks* → A16; A33 more → A34). From the supervisor dashboard (W3) the sidebar opens every admin screen,
and each admin screen's *Dashboard* item returns; *W6 Admin: test and publish a workflow version* (A05 → sandbox →
back → Publish version 4 → A05). Also linked: *Finish setup* → Setup is done; A04 *New queue*, *Add rule*, *Why did
this go here?*; A06 *New policy*; A08 *New macro*; every Settings tab opens the others; *W7 Set up with AI* (A01 *Set up* → A40 → *Suggest a setup* → A41 →
*Apply 6 changes* → setup step 5), and the *Ask AI* button on A05 and Branches opens A42 and A43 (*panel-right* returns); the inbox's *panel-left* collapses
the sidebar (`232:9712`) and the rail's button expands it. *W8 AI agents: create, test and publish* (A46 → *New AI agent* → A47 → *Create draft* → A48 Knowledge ⇄ Tools ⇄ Tests; A46 *AI policy* → A44; the *Returns* row → A48; A49 *Add a test* → A48 Tests; *AI agents* in the sidebar returns to A46).

**Components** (page 03 Components; node = component or component set):

| Component | Node | Variants / properties |
|---|---|---|
| Icon/* (97 Lucide icons, 24 px, 1.75 stroke; added for M8–M9: sparkles, circle-dashed, hourglass, circle, building-2; for AI agents: bot `339:1192`) | section `3:2` | instance-swap |
| System/Status bar, System/Home indicator | `4:3`, `4:13` | mocks only |
| Button | `4:45` | Style Primary/Secondary/Ghost × State Default/Disabled; Label, Show icon, Icon |
| IconButton | `4:52` | Style Plain/Subtle; Icon |
| Avatar | `4:59` | Size 40/48/72 × Shape Circle (person) / Square (company); Initials, Show initials, Show logo, Logo |
| VerifiedBadge | `4:69` | Label Icon/Text |
| StatusPill | `4:91` | Received, Assigned, In progress, Action needed, Resolved, Closed, Reopened |
| Badge/Unread | `4:92` | Count |
| Input | `4:115` | State Default/Focused/Filled/Error; Label, Show helper |
| Input/Phone | `4:116` | Business numbers only (D-094) |
| OtpCell | `4:132` | Empty/Filled/Focused/Error |
| FilterChip | `4:137` | Selected; Label |
| SearchField | `4:138` | Placeholder |
| AppBar/Large, AppBar/Back | `5:11`, `5:27` | Title, Show actions / Show trailing |
| BottomNav | `5:155` | Retired by D-090 (kept for archived frames) |
| **Dock** | `123:623` | State Home ("Ask or search") / Home typing / Inbox / Signed out / Chat / Listening / Search (query kept on results, ✕ closes; D-097) (D-090, D-092). Used on Home, Inbox, the Veryheard AI chat (C14) and C47 |
| **LiveCard** | `123:716` | Kind Action needed / Update / Nudge / Draft; 300 wide, one button inside (D-091) |
| Icon/inbox | `123:515` | Dock's Inbox button |
| ConversationRow | `5:198` | Read/Unread/Action needed |
| MessageBubble | `5:240` | Incoming; Outgoing Sending/Sent/Read/Failed |
| Chat/Date, Chat/System | `5:241`, `5:243` | Label |
| ChatCard/Case opened, /Update, /Info request, /Resolution prompt | `5:245`, `5:259`, `5:266`, `5:280` | — |
| Composer | `5:321` | Empty/Typing |
| ProgressTracker | `6:340` | Received … Closed, Action needed, Reopened |
| CaseCard | `7:227` | Default/Action needed/Resolved |
| ListRow | `6:405` | Label, Value, Icon |
| Toggle | `6:417` | On |
| SharingNotice | `6:418` | — |
| Banner | `6:445` | Neutral/Warning/Offline |
| RadioRow | `6:453` | Selected; Label |
| Sheet/Header | `6:454` | Title |
| Button (Destructive) | `4:45` | Style Destructive × Default/Disabled (added) |
| System/Scrim | `26:342` | 40 % black behind sheets and dialogs |
| Dialog | `26:379` | Tone Default/Destructive; Title, Body |
| MenuItem | `26:446` | Tone Default/Destructive; Label, Icon |
| Toast | `26:563` | Neutral/Success/Error; Message, Show action, Action |
| ReactionBar, ContextMenu/Message | `26:683`, `26:700` | Long-press on a message |
| Checkbox | `26:728` | Type Square/Circle × Checked |
| Textarea | `26:729` | Label |
| ListRow/Toggle | `26:740` | Label, Description |
| Skeleton/Row, Skeleton/Card | `26:746`, `26:751` | Loading placeholders |
| EmptyState | `26:757` | Title, Body, Icon, Show action |
| SectionHeader | `26:769` | Label |
| Progress/Linear | `26:771` | Upload progress |
| Logo/* (10 sample brand logos) | section `44:325` | Mock-up assets only; Avatar shows them via Show logo + Logo (instance swap) |
| CompanyTile | `45:253` | Logo, Name, Caption, Show caption, Show verified. 96 wide, 64 logo, centred text (D-080) |
| CategoryTile | `45:266` | Label, Icon. One row, 48 tall, hugs its label, 20 icon (D-080) |
| IntentTile | `45:273` | Label, Icon ("What do you need help with?"). 56 tall, 32 icon box, `small` label (D-080) |
| CompanyCard, CompanyRow | `45:283`, `45:302` | Logo, Name, Meta, Signals, Show signals, Show verified; 48 logos (D-080); CompanyRow also Show logo, Show initials, Initials, Show unclaimed (D-078; example beside it) |
| SearchBar | `45:348` | Empty/Typing |
| ScopeTabs | `45:496` | Active All/Companies/Chats/Cases |
| SearchRow | `45:562` | Recent/Company/Chat/Case/Category |
| FilterChip (Dropdown) | `4:137` | Type Toggle/Dropdown × Selected |
| System/Keyboard | `45:349` | Mock-up only |
| BottomNav (floating glass) | `5:155` | Retired (D-090); the Dock uses the same `glass/bar` effect |
| StatusPill (Waiting for company) | `4:91` | Added variant: hollow dot, neutral; used only for `pending_company` |
| TypingIndicator | `62:396` | Three dots on `bg/subtle`; animate in code, respect reduced motion |
| UnclaimedBadge | `62:401` | Label ("Not on Veryheard yet"); dashed circle icon, never coloured |
| ChatCard/Company match | `62:478` | State Not on Veryheard / On Veryheard |
| ChatCard/Case draft | `62:480` | Title, fields, photos, sharing line, Edit / Send case |
| JoinTracker | `62:527` | Five steps (written, number checked by phone, link sent, they join, they reply) replacing ProgressTracker while waiting for a company |
| AIPrompt | `114:666` | Placeholder; photo and voice buttons, send. Home only (D-081) |
| NeedsYouRow | `114:765` | Kind Action needed / Nudge / Continue; Title, Meta (D-081, D-088) |
| Composer (AI, Listening) | `5:321` | Added State=AI (photo + mic) and State=Listening (D-086) |
| SearchRow (Ask AI) | `45:562` | Added Kind=Ask AI: black icon box with sparkles, quoted text (D-082) |
| CaseCard (summary) | `7:227` | Added Summary (text) and Show summary (D-085) |
| Icon/house | `113:458` | Home tab icon |
| Icon/route | `416:4071` | Lucide *route*; *Queues & assignment* in the workspace sidebar (D-163) |
| Site / Navigation / Desktop, Site / Footer / Desktop, Site / Navigation / Mobile | `276:2`, `276:24`, `276:47` | Website bars in section *Website (page 09, D-063)* `418:1475` (D-163): Veryheard mark and `web/wordmark`, links, *Open workspace* |
| WS/SidebarRail | `405:41516` | Collapsed sidebar, 64 wide (D-108), variants Active Inbox / Cases / Dashboard; items are `WS/RailItem` (`405:41372`, State Default / Active, Icon, Show dot) |
| Icon/panel-left, Icon/panel-right | `231:1217`, `231:1220` | Lucide; collapse and expand the sidebar and the Ask AI panel (D-108) |
| WS/Sidebar | `167:1120` | One variant per page (Dashboard, Inbox, AI review, Cases, My tasks, Customers, Analytics and every Manage page; D-162), plus *Your account* (`463:2`, 2026-11-28: no item highlighted, the name footer selected; used on A55 and every page opened from the account menu): items are `WS/SidebarItem`, folders open under Inbox (D-099); properties Organisation, Name, Status; organisation logo and avatar exposed; *panel-left* collapses it to `WS/SidebarRail` (D-108). *Queues & assignment* uses `Icon/route` (D-163). |
| WS/InboxRow | `167:1185` | State Default / Selected / Unread; Name, Channel, Waiting, Preview, Case; nested `WS/SlaBadge` |
| WS/Composer | `167:1262` | Mode Reply / Reply · AI draft / Internal note (yellow, "Not sent to the customer", *Add note*); `ComposerWithModes` in code |
| WS/SlaBadge | `166:649` | State On track / At risk / Breached / Paused / Met; Label |
| WS/StateChip | `166:668` | New / Assigned / In progress / Waiting on customer / Resolved / Closed |
| WS/InternalNote | `166:669` | Body; `internal-*` yellow, dashed border, lock (D-014); `InternalNoteBubble` in code |
| WS/AIBox | `166:678` | Label, Body; staff AI summary, draft note or task briefing (D-099, Q-030) |
| WS/KpiCard | `374:14714` | Trend Positive / Negative / Neutral colours the comparison (success, danger, grey); Label, Value, Comparison, Sample (`docs/features/reporting/README.md`); never ranks people |
| WS/SidebarItem | `405:2116` | Level Top / Folder × State Default / Active; Label, Icon, Count, Show count |
| WS/TestPanel | `406:20609` | The A48 Test panel (ask as a customer, answer, sources, checks, decision); used on five A48 tabs, overridden on Tools and Tests |
| WS/TopBar | `254:9712` | Search (480 max, shrinks in a narrow column) centred, Ask AI at the right (D-107, D-108); no border by default, bottom border on Inbox and case detail; Search and Ask AI exposed |
| WS/SetupHeader | `261:10258` | Setup-mode top bar: wordmark, Context, Exit label, Ask AI (boolean) (D-105, D-106) |
| WS/PageHeader | `255:9946` | Title, Subtitle (counts need a definition, docs/features/reporting/README.md), Secondary action, Primary action (both buttons exposed) |
| WS/CardHeader | `249:8942` | Title; Action + Action label; Status (nested WS/StatusTag) |
| WS/StatusTag | `247:8717` | State On (success dot) / Off; Label (Live, Connected, Installed, Verified until …, Later) |
| WS/Field | `251:8905` | Type Text / Select / Multiline; Label, Value, Icon. Desktop density: 14 label over a 44 box (customer screens use `Input`) |
| WS/SelectBox | `255:10514` | Value; 42 high, no label (Add rule conditions) |
| WS/Note | `251:9085` | Text, Icon; inline hint on bg/subtle |
| WS/CheckRow | `252:9152` | State Done / To do / Current / Needs action / Note; Title, Description, Show description |
| WS/SetupStep | `252:9412` | State Done / To do; Step, Action (A00 checklist) |
| WS/StepperItem | `252:9585` | State Done / Current; Label, Number (A00 stepper) |
| WS/SettingsNav, WS/SettingsNavItem | `253:9852`, `253:9344` | The 14 settings sections in order; item State Default / Active / Link (↗ opens another page) |
| WS/Tab | `253:10399` | State Default / Active; Label with its count |
| WS/SegmentedControl, WS/Segment | `253:10455`, `253:10442` | Work mode Chats / Cases / Tasks (A31); Segment State Selected / Default |
| WS/StageCard | `249:8727` | Selected No / Yes; Name, Extra; exposed Number and two WS/DetailPair (Customers see, State) (D-104) |
| WS/RuleRow | `249:8631` | Rule; exposed Number |
| WS/NumberBadge | `247:8520` | Shape Square (rules) / Circle (stages) × State Default / Selected; Number |
| WS/DetailPair | `247:8586` | Label, Value (read-only) |
| WS/DialogHeader | `255:10353` | Type Description (title, description, close) / Context (title and a short note) |
| WS/DialogFooter | `255:10402` | Align End / Start; Cancel and Confirm exposed |
| WS/AIPrompt | `252:9614` | Size Main / Panel; Prompt; Send exposed (D-106) |
| WS/AIChange | `254:10360` | Type Review (checkbox, Edit) / Proposal (add, change or remove icon); Title, Detail, Icon |
| WS/AILabel | `255:10464` | Label; sparkles icon marks AI-written content |
| WS/AIAgentAvatar | `342:1215` | 32 × 32 black square with the bot glyph; staff-side identity of an AI agent (D-153); customers see the company logo with an AI badge |
| WS/SourceRow | `342:1223` | Number, Icon, Title, Meta (collection · audience · cited or not), Score; a source an AI answer used (D-155) |
| WS/SettingRow | `370:13515` | Control Toggle on / Toggle off / Radio on / Radio off / Tag / Value / None; Title, Description, Show description, Icon (swap), Show icon, Value; hairline on top; Tag exposes `WS/StatusTag`. One setting or one line in a workspace card |
| WS/Radio | `370:13462` | Selected True / False |
| WS/ReviewBar | `371:1319` | Type Review (Why?, Flag, Correct, Approve) / Approve first (Why?, Discard; send or edit in the composer); Title, Detail (D-147, D-157) |
| WS/ReviewRow | `371:1364` | State Default / Selected; Customer, Due, Agent, Answer (two lines), Meta; Kind exposes `WS/StatusTag` (Sent, Draft); A45 |
| WS/ListItem | `379:1378` | State Default / Selected; Title, Meta, Count, Show meta, Show count; rows in a list pane (topics, related cases) |
| WS/Suggestion | `381:15881` | A team-facing AI agent's suggestion: Label (exposed `WS/AILabel`), Title, Detail, Apply / Alternative / Dismiss buttons exposed, Show alternative; dashed border until applied (D-160) |
| WS/TableCell | `382:1389` | Type Header / Text / Muted / Title + meta / Tag; Text, Meta. Rows are auto-layout frames; head row on bg/subtle |
| WS/StepperItem (Upcoming) | `252:9585` | Added State=Upcoming (outline number, secondary label) for later setup steps |
| WS/ConversationHeader | `255:10549` | Name, Detail; Avatar, Transfer, Close and More exposed |
| WS/InboxListHeader | `255:10663` | Title, Count; filter button |
| WS/WorkStrip | `251:9260` | Text; which company the person is working for in the Veryheard app (D-102) |
| ChatHeader | `265:6648` | Name, Status; Logo (rounded square), Verified, Back and Menu exposed (C30, C14) |
| FactRow | `265:7213` | Style Fact / Link; Text, Icon (C23, C90) |
| TimelineItem | `265:7476` | Time, Event (C41) |
| NotificationRow | `265:7553` | Unread No / Yes; Title, Body, Time, Icon (C50) |
| AppBar/Home, AppBar/Context, AppBar/Title | `265:7649`, `265:7710`, `265:7780` | Home: history and account (C15). Context: back and a label (C07). Title: 22 Bold, bell, account (C16). Sub-screens use AppBar/Back |
| GroupLabel | `265:7812` | Label (search suggestion groups, C20) |
| ListNote | `265:7827` | Text (explains a list, C13) |
| ChecklistItem | `265:7841` | Text (C31) |

**Fix plan, 28 Nov 2026 (D-162).** Every spacing, radius and stroke on pages 03, 10, 11, 12, 20 and 25 is bound to a variable (new half steps `space/6`, `space/10`, `space/14` and `radius/xs`); every text uses a style (canvas labels `canvas/*`, posters `poster/*`, `wordmark/splash`, `code/snippet`, `emoji`); every workspace table uses `WS/TableCell` (83 composite cells keep their badges and icons); sidebars use page variants instead of highlight overrides; hidden dead layers were removed and generic layer names replaced; every variable, style and component has a description; screen frames carry a layout grid style and a Dev Mode annotation with the spec path. Sections become *Ready for dev* only when Gordon marks them.

**Asset check, 24 Nov 2026 (D-109).**

- Icons: every icon is a component in section `3:2`; there are no loose vectors.
- Instances: every instance on pages 10, 11 and 20 links to a local component on page 03; none is broken or detached.
- Repeated widgets: each one is now a component. The workspace set is in section *Workspace widgets* `246:995` and the customer set in *App widgets* `261:17192`.
- Layout patterns: tables (header and cells), cards, dialog and drawer shells, and list or bubble wrappers are built from components rather than registered themselves.
- Descriptions: every component has one.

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
