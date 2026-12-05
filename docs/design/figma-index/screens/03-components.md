# Screen inventory: Page 03 Components

Part of the [screen inventory](../screen-inventory.md): Figma file `Gkx2Mbj290XuGr1Zfgc8J2`; the notes there apply to every page.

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
