# Screen inventory: Page 25 Platform console

Part of the [screen inventory](../screen-inventory.md): Figma file `Gkx2Mbj290XuGr1Zfgc8J2`; the notes there apply to every page.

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
| M0 | Placeholder until the M0.11 shell (D-215), 1440, section `557:43527` | `557:43528` | draft |
| M0 | No access: the route guard refuses (D-215, M0.6d), 1440 | `557:43535` | draft |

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
