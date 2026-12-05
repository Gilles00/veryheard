# Platform console

The Veryheard operator's console (`apps/console`, `console.veryheard.com`) for running the network, not for
managing any company's support work. Governance rules: `docs/features/platform-governance/README.md`.
Figma: page 25 Platform console: every page S00–S15 (S05 BPO providers drawn for Phase 3), all 17 S13 tabs, and the dialog or drawer behind each action button with the confirmation the person sees afterwards (`docs/design/figma-index/screens/25-platform-console.md`). Screens not drawn yet are
designed in Figma before they are built, or built from the design system only with Gordon's recorded answer (D-161); screenshots in the PR.

## Access

- Own domain `console.veryheard.com`, own Vercel project; optional IP allow-list (Vercel firewall) once there are
  staff outside one location.
- Sign-in (S00, S00a forgot password, S00b new password): email and password or a passkey, then a passkey or authenticator code (never an email code, D-164); every `platform_*` RPC checks `private.is_platform(role)` and `aal2`. Screens: `docs/experiences/company-workspace/sign-in-and-security.md`.
- Platform roles and separation of duties: docs/features/platform-governance/README.md (including the solo-founder rule).
- Every action writes `platform_audit_log` (hash-chained).
- The console host sits behind Cloudflare Access (Zero Trust) with a separate identity check before the
  app's own sign-in (D-120); cookies `SameSite=Strict`.

## Layout

Sidebar: Dashboard · Organisations · Verification & Trust · Consumer Safety · BPO Providers (Phase 3) ·
Subscriptions & Billing · Usage & Integrations · Analytics · Incidents & Operations · Data Governance ·
Audit & Access · Product Configuration · Settings. Items follow the member's platform roles; a page opened from a link
that the member's roles don't allow shows *No access* with their roles, the role it needs and *Request access* (sent to
`root`, dual control); nothing from the page is loaded. Top bar: environment, search (names, IDs and metadata only; never
case or message content, D-029) and the notifications bell (work for the member's roles only). The member's name at the
bottom of the sidebar opens the account menu: *Your account*, *Security & sign-in*, *Notifications*, *Sign out*.

## Screens

| ID | Screen | View | Actions | Boundary | Module |
|---|---|---|---|---|---|
| S01 | Dashboard | New / active / verified companies, weekly and monthly active customers, cases created and resolved, customers active with ≥ 2 companies, MRR, NRR, active seats, open incidents, uptime, fraud flags | Filter by market, plan, period; open queues | Counts and aggregates only | M13 (metrics M16) |
| S02 | Organisations | Registry: names, owner, kind, plan, verification, market, health, status flags | Create organisation and invite owner (pilot, D-007); set status (onboarding, active, quarantined, suspended, closed) with reason; request remediation | Minimum metadata; content only via support access | M13 |
| S03 | Verification centre | Requests, evidence (phone and domain checks, premises video, optional supporting document; no business registers, D-101), reviewer notes, expiry and re-certification queue, badge rules | Approve, reject, request changes, second reviewer for high risk, revoke, publish the public explanation | Evidence restricted and retention-limited | M13 |
| S04 | Consumer safety | Reports, spam patterns, appeals, risk flags, blocked actors | Investigate under support access, warn, limit visibility, block, preserve evidence, decide appeals | No unrelated messages read | M13 |
| S05 | BPO providers | Provider profiles, KYB, grant summaries, attestations, risk alerts | Approve provider status, revoke for fraud or security | No private contract detail beyond purpose | Phase 3 |
| S06 | Subscriptions & billing | Plans and versions, trials, subscriptions, credits, invoices, failed payments, dunning, revenue | Create or retire plan versions, schedule price changes, credits, refunds, disputes | Four-eyes for bulk price or refund changes | M12 |
| S07 | Usage & integrations | WhatsApp API health, email delivery, webhook failures, dead-letter queue, AI and voice consumption by provider, failovers, storage, rate limits | Retry dead letters, disable a failing connector, fair-use caps, rotate platform credentials | Company tokens never shown | M11 |
| S08 | Analytics | Funnel, activated tenants, paid seats, cohorts, network repeat rate, resolution outcomes, gross margin | Compare markets, export aggregates | De-identified or aggregate only | M16 |
| S09 | Incidents & operations | Status of API, database, queues, notifications, storage; error budgets; on-call; incident timeline | Open incident, page, roll back, publish status, retrospective | Emergency access time-limited and audited | M14 |
| S10 | Data governance | Privacy requests, retention configuration, processing map, export and deletion jobs, legal holds, breach register, DPA versions | Approve, assign, track deadlines, verify erasure | Controller / processor roles documented | M14 |
| S11 | Audit & access | Platform actor log, verification decisions, billing changes, support access grants and reads, configuration events; hash-chain check | Review, approve or revoke support access, export signed report | Root separated from privacy, finance and support | M13 |
| S12 | Product configuration | Feature flags and cohorts, onboarding templates (default workflow, SLA, case types per vertical), languages, case taxonomy defaults, notification templates, app minimum versions | Staged rollout, kill switch, set `app_config` | Never edits a company's workflows | M13 |
| S13 | Settings | Tabs below | Approval, audit, rollback for high-risk changes | Never duplicates company settings | M13 onwards |
| S14 | Claims & unclaimed profiles | Claims log (company, claimant, method: phone or work email, contact used, role, claimed at, waiting cases count) and frozen claims (second claims, "not the real business" reports, high-risk categories; D-100), unclaimed profiles (cases waiting, contacts and their sources, calls and outcomes, notices sent, opt-outs, reports), duplicates | Confirm or reverse a frozen claim with a reason; approve, unlist or relist an unclaimed profile in search (D-078); merge duplicate profiles; stop notices; remove a profile that is not a business | Reviewers see case counts and types, never case text, until a support-access grant (D-029) | M8–M9 |
| S15 | Your account | Profile, Security & sign-in (the A55 page: passkeys, authenticator, backup codes, password, devices; email codes not allowed as a second step, D-164), Notifications, Language & display | Add or remove methods, new backup codes, sign out other devices | Own account only; roles are changed by another member in S13 Security & access | M13 |

### S13 Settings tabs

| Tab | Controls | Guardrail |
|---|---|---|
| Platform identity | Operator legal entity, support domain, URLs, global branding | Governance approval |
| Markets & localisation | Markets, languages, formats, currencies, emergency number per market | No unsupported market claims |
| Registration | Customer sign-up rules, OTP limits, company onboarding rules, name rules (no "verified", no impersonation) | Abuse rate limits |
| Verification standard | Evidence per entity type, risk tiers, review cadence, badge policy | Submitter ≠ approver |
| Standard milestones and templates | The milestone words customers see (D-104) and the industry workflow templates companies start from | Wording reviewed once, used by every company; a request from one company adds a milestone for all |
| Plans & entitlements | Catalogue, limits, trials, grace periods, BPO pools | Versioned; notice before material change |
| Payments & tax | Provider, tax profiles, receipts, reconciliation | Finance only; sandbox tests |
| Service operations | Maintenance windows, incident severities, availability policy | Scheduled announcements |
| Provider connections | Meta / WhatsApp, email, SMS, push, storage, AI, analytics | Secrets in Vault; vendor review |
| Trust & moderation | Report categories, spam thresholds, bans, appeal periods, ranking safeguards | No opaque or discriminatory moderation |
| AI governance | Approved providers and models per capability (chat, web lookup, voice, staff assist) in failover order, test-set results, budgets, kill switches, call script versions and limits, prohibited actions, redaction | At least two providers per capability (D-074); tenant consent; audit |
| Privacy & retention | Retention ranges, deletion pipelines, backup lifecycle, transfer policy, legal holds | Per-market legal analysis (Q-016, Q-017) |
| Security & access | Platform roles, MFA, session limits, IP allow-list, key rotation, access reviews | Dual control on access changes |
| Developer platform | API keys, rate limits, webhook signing, sandbox | Deprecation policy |
| Feature management | Flags, cohorts, kill switches, deprecation calendar | Approval and rollback |
| Audit & compliance | Audit retention, access reports, vendor reviews, incidents | Independent reviewer where possible |

## v3 additions to S13 Settings

| Tab | Controls | Guardrail |
|---|---|---|
| Markets & localisation | Adds outreach switches per market (email, calls, SMS; D-127), Stripe currencies and tax settings per market, high-risk categories per market | Calls and SMS only with a recorded legal sign-off |
| AI governance | Routes per capability with eval results and D-134 terms checklist, budgets, kill switches, prompt versions and rollout stage; companies' own keys (D-179): how many companies have a key per provider and their failure rates, and the kill switch `org_ai_keys_enabled` | Two routes per capability; evals passed; operators never see a company's key |
| Payments & tax | Stripe mode (test/live), API version, webhook health, reconciliation drift | Finance only; live mode after the company's Stripe account is live (D-140) |
| Maps | Google Maps quotas and spend per key | Alert at 80 % of budget |

## What each action opens

Every action that changes something opens a dialog (or a drawer for a record) over the page it came from, asks for a
reason where the change affects a company or a person, names the second approver where one is needed, and ends with a
short confirmation (toast) saying what happened and what happens next. Kill switches act at once without approval and
are logged; turning one back on needs the usual approval. Designs: page 25, one row per sidebar area in sidebar order,
the page first and then what each action opens, numbered in click order.

| Page | Action → what opens |
|---|---|
| S02 | Create organisation → dialog; row → organisation drawer; *Quarantine*, *Suspend* (second approver; customers with open cases told how to reach the company), *Request remediation* → dialogs |
| S03 | *Request changes* (what is missing, message, deadline, reminder after 7 days), *Reject* (reason shown to the company; impersonation also opens a trust report) → dialogs |
| S04 | *Decide* → dialog: no action, warn, limit visibility for 30 days or block; preserve evidence; appeal within 14 days; a ban needs a second reviewer |
| S05 | Row → provider drawer (KYB, attestation, client grants, risk alerts); *Approve provider*, *Revoke* → dialogs (Phase 3) |
| S06 | *Issue a credit or refund* → dialog (credit on next invoice or refund to card; bulk changes four-eyes) |
| S07 | *Pause sends*, *Retry*, *Discard* (dead letters), *Rotate platform credentials* (second approver, overlap window), *Set cap* → dialogs |
| S08 | *Export aggregates* → dialog (small groups merged, logged) |
| S09 | *Post status update* (a second person approves), *Turn off WhatsApp sends* (kill switch), *Roll back* (second approver except during SEV1), *Resolve*, *Schedule maintenance* (72 h notice) → dialogs |
| S10 | *New request* → dialog; request row → drawer with steps and *Verify erasure*; *Record a breach* (72-hour clock), *Add hold* (two people), *Edit ranges* (legal review; never deletes early) → dialogs |
| S11 | *Approve* (fresh passkey or authenticator check) and *Deny* (reason shown to the requester) for break-glass → dialogs |
| S12 | Flag row → flag editor drawer with stages, health, *Advance* (second approver for high risk), *Pause*, *Roll back*; *New flag* → dialog |
| S13 | Rotate a secret, Start an access review, Add an AI route (runs the test set), Add a market (draft), Publish a legal version, New plan version, Switch payments to live, Add a connection → dialogs |
| S14 | Frozen claim → decision dialog: confirm the new claim, reverse it, or ask both for evidence; both people emailed |

Values shown in the S13 tabs and dialogs (limits, periods, budgets, thresholds) are samples for review; only those that
cite a decision are rules.

## MVP subset (M13, before the first pilot)

S02 (create org, status), S03 (manual verification), S04 (reports queue), S11 (audit, support access approval),
S12 (flags, app minimum versions, onboarding templates), S06 (plans and seat counts without payments), S01 with
simple counts. S14 arrives with M8–M9. Everything else as its module arrives.
