# Figma design brief

**What to design:** the Veryheard customer app for web (PWA) and Flutter (Android, iOS), the website widget, and
the workspace. **Who it is for:** whoever designs in Figma, the Flutter developer, and Claude Code (through the
Figma MCP server). The customer screen specs live in
`docs/experiences/customer/` and `docs/experiences/website-widget/README.md`.

## 1. The product in one page

Customers use Veryheard to reach companies, talk in a familiar chat, and follow problems until they are solved.
Companies use the workspace to turn those chats into **cases** with one owner, internal teamwork, service targets
and honest progress updates.

What makes it different, and what the design must make visible:

1. **Progress you can trust**: every case answers three questions at a glance: *Who has it? What is happening?
   What happens next, and when?*
2. **Real identity**: verified companies are clearly marked; nothing a company writes can imitate that mark.
3. **Familiar chat, structured underneath**: customers never have to "file a ticket"; cases appear inside the
   chat as chips and cards.
4. **Honesty about time**: no invented dates. An expected date appears only with its basis ("based on Nile
   Fresh's 48-hour service target").

How customers arrive (the entry wedge, D-005): mostly by **scanning a company's QR code** or tapping its link or
website widget. Discovery inside the app grows later. Design the first-time arrival from a company link as the
most important flow, not the store-install-then-browse flow.

## 2. Design goals and how we will know

| Goal | Measure in usability tests (5–8 customers per round) |
|---|---|
| A first-time customer reaches a company chat fast | From scanning a QR code to sending a first message in under 90 seconds, without help |
| Customers understand case status | After seeing a case for 5 seconds, they can say who has it, what's happening and what's next |
| Customers know when they must act | "Action needed from you" is noticed from the Chats or Cases tab without opening the case |
| Customers trust identity | They can explain what the verified badge means and how to report a fake |
| Low bandwidth is tolerable | Screens remain usable on a slow 3G profile; nothing blocks on images loading |
| Agents never send private text by mistake | In the workspace test, agents always recognise which mode they are typing in |

## 6. Step 1: Foundations (before any screen)

Decide and build on page `02 Foundations`, then get approval:

1. **Visual direction** (D-063): minimal and monochrome, with colour only in the semantic palette of
   docs/design/foundations/tokens.md.
   Test the palette on: a status pill set, the verified badge, an "Action needed" banner, a failed bubble.
2. Typography scale with Bricolage Grotesque and Work Sans at 100% and 200% text size.
3. Spacing, radius, elevation tokens; the 44pt / 48dp touch target rule.
4. Iconography (Lucide, D-045): pick the icon for each tab, each case state, each message status.
5. Empty-state illustration style (one sample).
6. App icon and splash for **Veryheard** (D-062), with the wordmark in Bricolage Grotesque.

## 10. Workspace core screens (design in Figma, D-040)

Full behaviour in `docs/experiences/company-workspace/README.md`; design these because they are what companies pay for.

- **A00 Onboarding and setup checklist**: wizard (company details → public profile and handle → invite team →
  case types and service hours → your link, QR code and widget), then a checklist card on the dashboard until
  done. Include **A00b QR poster and counter card** (printable A4 / A6 with "Need help? Chat with Fernway on
  Veryheard", the QR code and the short link): this is how J1 starts. *Finish setup* shows "Setup is done" (what
  just happened, optional next steps) or "One thing left" when a required item is missing.
  **Step 5 is the *Reach us on Veryheard* kit (D-151)**: one card per touchpoint (link, poster and counter card,
  website widget and *Get support on Veryheard* badge, help-page text, receipt and invoice footer, email
  signature, WhatsApp away message, phone-line script), each with *Copy* or *Download* and its own arrival
  count. The dashboard adds a "Support through Veryheard" card: arrivals per touchpoint and the share of new
  conversations that came through Veryheard. Spec: `docs/features/companies-and-claims/README.md`.
- **A01 Dashboard**: KPI cards with definition, comparison period and sample size; at-risk work list; supervisor
  actions; queue volume and case age charts.
- **A02 Inbox**: folders (Mine, Unassigned, Mentions, All open, queues) in the sidebar under Inbox (D-099); conversation list with channel icon,
  unanswered time, assignee and SLA badge; conversation pane with the **Reply / Internal note** composer (internal
  mode uses `internal-*` colours, a label "Internal note — not sent to the customer" and a different send button
  text: `Add note`); customer context panel with linked cases and `Create case`.
- **A03 Case detail (agent)**: header with case number, title, state chip, stage picker, owner picker, SLA badges
  and ETA; activity with public items and internal notes clearly different; tasks; details and custom fields;
  customer; history. Actions: `Publish update`, `Request details`, `Resolve`, more (merge, split, close).
- **A20–A22 Claim a business** (mobile web first, 393; M8–M9): case-link landing, choose how to confirm (a text to the
  confirmed number or a work email at the listing's domain), code and role, you're in (D-100). `docs/experiences/company-workspace/README.md`, `docs/features/veryheard-ai/README.md` §3.3.
- **A16 My tasks** (mobile-first, 393): tasks grouped Overdue · Today · Later, task detail with only the case
  summary the collaborator needs, `Mark done` / `I can't do it` (`Approve` / `Reject` on an approval task), internal
  note, add evidence photo (checklist and *I can't do it*: Q-031).
- **Staff AI assist** (D-099, Q-030): summary pinned in A02 and A03, AI draft in the composer ("AI draft · check
  before sending"), AI-filled *Create case* fields, "What you need to know" on a task. Every screen must still work
  with the AI parts switched off.
- **A30–A34 Work mode in the Veryheard app** (393, D-102): switch sheet, work inbox (Chats · Cases · Tasks), chat
  with an internal note, case, *Open this on a computer*. Every work screen shows "Work · <company>".
- **A40–A43 Ask Veryheard AI** (D-106): set up by describing the business, review the suggested setup, and the
  *Ask AI* button at the top right of every page, which opens a right panel that collapses with *panel-right* (D-107,
  D-108; proposal before → after, *Apply* / *Discard*). Every workspace page has a top bar with search centred that
  hides on scroll down; the sidebar collapses to an icon rail with *panel-left*.
- **Manage dialogs**: A04 New queue, Add rule, Why did this go here?; A05 Test on a sandbox case and Publish
  version N; A06 New policy; A08 New macro. **Settings**: every A15 tab except BPO delegation.
- **Other workspace screens** (D-103): A03 list, A04–A09 and A11–A15, drawn on page 20 from `docs/experiences/company-workspace/README.md`;
  A10 BPO waits for Phase 3.

## 11. Flows to prototype (page `30 Flows`)

| ID | Flow | Screens |
|---|---|---|
| F1 | QR first visit (J1): scan, sign in, first message, agent opens a case, push, follow, confirm, rate | C22 → C07 → C02 → C03 → C04 → C30 (sharing notice) → C05 → C30 (case chip) → C41 → C43 → C44 |
| F2 | Customer reports an issue from the chat | C30 → C31 → C36 → C41 |
| F3 | Action needed: company asks for a photo | push → C41 (action needed) → C42 → C41 |
| F4 | Visit booked and expected date changes (J2) | C50 → C41 (update card, ETA with basis) |
| F5 | Customer says it is not fixed | C30 resolution card → C43 (No) → C41 reopened |
| F6 | Home: talk, type or scan (D-089–D-092) | Home → Dock typing → Ask Veryheard AI → C14; mic → listening → C14; camera → C22; live cards → C42 / C30; Dock → C16 Inbox (Chats ⇄ Cases) → back to Home |
| F7 | Report a fake company | C23 → C24 → C25 → reference |
| F8 | Delete account | C70 → C73 → C77 → confirmation |
| F9 | Website guest keeps history | G01 → G02 → G03 → G05 → C10 in the app |
| F10 | Offline send and retry | C30 offline → sending → failed → retry → sent |
| F11 | Desktop web from a shared link (page 11) | C90 desktop → Sign in (Apple, Google or email) → Inbox · Chats with the conversation open |
| F12 | Veryheard AI: company not on Veryheard (J7) | C10 → C14 welcome → company match → details → case summary → case sent → C41 / C30 waiting → C23 unclaimed |
| F14 | Another customer finds a company not on Veryheard (D-078) | C21 results → C23 from search → *Report a problem to them* → C14 started from a profile → details |
| F17 | Search for a company from the Dock (D-097) | Home → tap the Dock (before typing) → type a name → Send → C21 results → C23 profile; ✕ in the Dock returns to Home; no results → Ask Veryheard AI → C14 |
| F13 | A company claims its profile from a case link (J7) | SMS → A20 → A21 choose → A21 code and role → A22 you're in → A01 first day |
| F15 | Try before sign-in: scan a receipt (D-083, D-087) | C15 first run → C22 receipt → C14 read from your photo → details → summary → sign-in sheet → case sent |
| F16 | Case companion and reminder (D-085, D-088) | C15 nudge → C41 companion → *Send a reminder* / C47 Ask about this case |
| W1 | First day: set up the link and poster, open the inbox, reply with an AI draft, create a case, publish an update (claiming is F13) | A01 first day → A00 step 5 → A00b → A01 → A02 → create case → A03 |
| W2 | Agent writes an internal note, then switches to reply | A02 → Internal note → *Add note* → A02 |
| W3 | Supervisor sees a case near its target on the dashboard and reassigns it | A01 → *Reassign* → A03 |
| W4 | Field staff do a task on a phone | A16 list → task → *Mark done* → A16 |
| W5 | Staff use the Veryheard app in work mode (D-102) | A30 → A31 → A32 → A33; A31 Tasks → A16; A33 more → A34 |
| W6 | Admin tests and publishes a workflow version (D-104) | A05 → Test on a sandbox case → back → Publish version 4 → A05 |
| W7 | Set up with AI (D-106) | A01 *Set up* → A40 → A41 → *Apply* → A00 step 5; A05 / Branches → *Ask AI* → A42 / A43 |

## 12. Notification content (design the copy, not frames)

| Event | Title | Body |
|---|---|---|
| New message | Fernway | Grace: We've found your order and… |
| Case opened | Case FWM-1042 opened | Fernway is looking into "Missing item: oat milk, 6-pack" |
| Owner assigned | FWM-1042 | Grace from Support is handling your case |
| Details requested | Action needed | Brightfield Solar needs a photo of the inverter for BFS-311 |
| Update published | FWM-1042 update | Replacement packed. Delivery today 3–5 pm |
| Expected date changed | New expected date | BFS-311 is now expected by Fri 22 Nov |
| Resolved | Is it fixed? | Fernway marked FWM-1042 resolved. Let them know. |
| Reminder (waiting on customer) | Still need your reply | Brightfield Solar is waiting for details on BFS-311 |

Sensitive companies (health, finance) can switch push bodies to "You have a new message."

## 13. Sample data and edge cases

Use realistic data, not lorem ipsum, from the global launch markets (D-152). Full dataset, including phone
numbers, currencies and time zones: `docs/delivery/testing/demo-data.md`. No Ugandan names, places, numbers or UGX.

| Company | Handle / prefix | Status | Use for |
|---|---|---|---|
| Fernway Market (Seattle, US) | `fernway` / FWM | Verified | J1, most screens |
| Brightfield Solar (Manchester, UK) | `brightfield` / BFS | Verified | J2: technician visit, info request |
| Parcelwise Couriers (Melbourne, AU) | `parcelwise` / PWC | Joined, not verified | J3, unverified states |
| Okanagan Valley Orchard Growers & Farm Supplies Cooperative (Kelowna, CA) | `okanaganorchards` / OVO | Verified | Long-name truncation |
| Quayside Hardware (Dublin, IE) | none / QSH | Not on Veryheard | Cases for companies not on Veryheard, claiming |

Customer: Maya Chen (Toronto), email only, no phone (D-095). Agents: Grace (Fernway Support), Joel (Brightfield
technician). Figma text was switched to this set on 2026-11-27 (page 90 Archive left as it was).

Edge cases to show: 0 and 300 chats; a chat with 3 open cases; a case with 25 updates; very long titles;
missing logo; company closed now; company suspended; company left Veryheard (history readable, cannot message);
blocked company; failed uploads; a photo still uploading when the app goes offline; ETA moved twice; case merged;
case reopened twice; a company name trying to look official ("Verified ✓ Support") — the real badge is a
component, never text, and names like that are rejected at registration.

## 15. Plan

Design and discovery run together: use the clickable prototype in the customer and company interviews of
Phase 0 (`docs/delivery/roadmap/README.md`).

| Step | Output | Gate |
|---|---|---|
| 1 | Foundations and core components (§6, docs/design/components/README.md) | Approved by Gordon |
| 2 | Entry, chats, conversation (C00–C13, C22, C23, C30–C34) + F1 prototype | 5 customer tests on F1 |
| 3 | Cases and notifications (C40–C45, C50) + F2–F5, F10 | 5 customer tests |
| 4 | Account, help, safety, web layouts and web-only screens (C60–C92, page 11) + F7, F8, F11 | Review with the Flutter developer for feasibility |
| 5 | Widget (G01–G05) and workspace core (A00–A03, A16, QR poster) + F9, W1–W7 | 3 agent tests with pilot companies |
| 6 | P1 screens (C20–C21 full, C13, C36, C46, C62, C74, C75) | Before Phase 2 |
| 7 | Veryheard AI and claiming (C14, waiting variants of C23 / C30 / C41, A20–A22) + F12, F13 | 5 customer tests on F12; 3 business owners on F13 |
| 8 | AI-first (C15, C11 ask, C22 receipt, C14 photo / voice / sign-in and fallback states, C31 AI draft, C41 companion and nudge, C42 check, C47) + F6, F15, F16 | 5 customer tests on F15, including people with no account |
| 9 | AI agents (D-146–D-149, D-153–D-160; page 20 rows 11 and 12, all drawn 2026-11-28): A46 AI agents roster, A47 *New AI agent*, A48 AI agent tabs (Job, Knowledge, Tools, Where it works, Review & autonomy, Tests, Performance) with the Test panel and *Publish*, A44 *AI policy*, A49 *Why did the AI say this?*, A04 AI agents in queues; earlier scope: A44 AI agent settings with *Test the agent*; A45 AI review and *Knowledge gaps*; A02 states (AI draft with sources, AI answer with review bar, hand-off note, analysis chips, WhatsApp window closing); A08 AI use and *Import*; C30 and G03 "Veryheard AI for <company>" messages and the hand-off text; work-mode A32 review; A59 *AI providers* with its dialog, used-up and empty states and the A44 *When credits run out* line drawn 2026-11-28 (D-179); still to draw: the A59 row menu and the A46 chip | 3 agent tests with pilot companies; 5 customers on WhatsApp-style and app chats |

Owner and dates: set by Gordon.

## 16. Definition of done for a screen

- [ ] Every state in §8 for that screen exists as a frame (default, empty, loading, error, offline, edge cases)
- [ ] Mobile frame at 393 checked at 360 and 430; desktop frame for C10, C30, C40, C41, C90
- [ ] Only variables and text styles; only library components; auto layout; no detached instances
- [ ] Final English copy; strings that change by data are marked
- [ ] Annotations: taps, limits, errors, platform differences
- [ ] Accessibility checklist (§14) done
- [ ] Section marked "Ready for dev"; node IDs recorded in the page's file in docs/design/figma-index/screens/

## 17. Out of scope for design now

Public ratings and reviews, payments, maps and live tracking, social features, company-to-company chat, BPO
workspace screens, console screens, workspace configuration screens (built from docs/experiences/company-workspace/README.md), dark mode (Q-011),
languages other than English (Q-009).

## 18. Open design questions

Q-009 languages · Q-011 dark mode · Q-015 public reply-time metric · Q-022 voice notes. (Name, domain and visual
direction are settled: D-062, D-063.) Answers go into `docs/architecture/decisions/README.md`.
