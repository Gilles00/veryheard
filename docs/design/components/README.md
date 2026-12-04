# Components

Same names in `packages/ui` (React) and the Flutter widget library (`apps/mobile/lib/core/ui/`). Every repeated
widget is a registered Figma component (D-109).

**Foundation**: `Button` (primary, outline, ghost, destructive; loading blocks a second press; disabled 50%),
`IconButton`, `Input`, `PhoneInput` (country picker + national formatting; business numbers only, never a customer's own, D-094), `OtpInput` (6 cells, paste, autofill),
`Select`, `Textarea`, `SearchField`, `Checkbox`, `Switch`, `RadioGroup`, `Sheet` (bottom sheet; dialog on ≥ 768px),
`Dialog`, `Toast`, `Banner` (info, warning, offline, maintenance), `Avatar` (circle = person, rounded square = company; logo or initials), `Pill`,
`Skeleton`, `EmptyState`, `ErrorState`, `ListRow`, `SettingsRow`, `SectionHeader`, `BottomNav`, `NavRail`, `TabBar`.

**Customer**: `VerifiedBadge` (icon + "Verified", tappable → C24), `CompanyHeader`, `CompanyRow`, `ConversationRow`
(logo, name, badge, preview, time, unread count, muted icon), `MessageBubble` (incoming / outgoing; text, image,
document, case update, info request; states sending, sent, delivered, read, failed-retry, edited), `DateSeparator`,
`SystemMessage`, `CaseChip` (case no + label, inline in chat), `Composer` (text, attach, camera, send; later voice),
`AttachmentTile`, `MediaGrid`, `StatusPill` (one variant per customer label), `ProgressTracker` (5 steps +
action-needed and reopened variants), `CaseCard`, `TimelineItem` (milestone, public update, reply), `InfoRequestCard`,
`EtaLine` (date + basis), `ResolutionPrompt`, `RatingInput`, `SharingNotice`, `QrScannerFrame`, `PermissionPrimer`,
and for Veryheard AI (M8–M9): `TypingIndicator`, `UnclaimedBadge`, `ChatCard/Company match`, `ChatCard/Case draft`,
`JoinTracker`, `QuickReplies` (a wrap of `FilterChip`s); screen parts registered by D-109: `ChatHeader`, `FactRow`, `NotificationRow`, `AppBar` (Home, Context, Title), `GroupLabel`, `ListNote`, `ChecklistItem`; for the AI-first app (D-081–D-088): `AIPrompt` (Home prompt with photo and voice), `NeedsYouRow` (Action needed / Nudge / Continue), `Composer` states AI and Listening, `SearchRow` Kind=Ask AI, and the `Summary` line on `CaseCard`. Design principles v2 (D-089–D-092): `Dock` (the one input: switch place, field, camera, mic; replaces `BottomNav`) and `LiveCard` (something that needs the customer, with its action inside).

**Workspace** (adds): `Sidebar`, `OrgSwitcher`, `ClientContextBar` (BPO), `InboxRow`, `ComposerWithModes` (Reply /
Internal note, using `internal-*`), `InternalNoteBubble`, `CustomerContextPanel`, `CaseHeader`, `StateChip`,
`StagePicker`, `OwnerPicker`, `SlaBadge` (on track, at risk, breached, paused, met), `TaskList`,
`EscalationBanner`, `StatCard`, `KpiCard` (value, comparison, sample size, definition tooltip), and the admin
set: `DataTable`, `Toolbar`, `Drawer`, `ConfirmDialog`, `Toggle`. Drawn on page 20 (D-109): `TopBar`, `SetupHeader`,
`PageHeader`, `CardHeader`, `StatusTag`, `Field`, `SelectBox`, `Note`, `CheckRow`, `SetupStep`, `StepperItem`,
`SettingsNav`, `Tab`, `SegmentedControl`, `StageCard`, `RuleRow`, `NumberBadge`, `DetailPair`, `DialogHeader`,
`DialogFooter`, `AIPrompt` (setup), `AIChange`, `AILabel`, `ConversationHeader`, `InboxListHeader`, `WorkStrip`.

## Rules

- A component has every state from Figma (default, pressed, focused, disabled, loading, error) and its
  accessibility label rules; Storybook (web) and a widget gallery (Flutter, dev flavour) show them all.
- A screen never restyles a component locally; missing variants are added to Figma first, then to both libraries.
- Components that render user content (`MessageBubble`, `TimelineItem`, notes) use the safe Markdown renderer and
  never raw HTML.
