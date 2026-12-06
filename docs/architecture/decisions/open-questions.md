# Open questions

Do not implement anything that depends on a question marked **blocking** for that item. Until answered, the
**default** applies everywhere else. When Gordon answers, move the answer into a decision (next free ID in
`README.md`) and strike the row here with a pointer.

## Open

| ID | Question | Blocks | Default until answered |
|---|---|---|---|
| Q-032 | **First launch markets.** Which countries do companies sign up from first (sets tax registration, currencies, telephony rules, legal review scope, store availability)? | M12.4 (tax), M9.6 (outreach), M14.6 (go-live) | US, UK, Ireland, Canada, Australia; customers anywhere; prices USD with GBP and EUR |
| Q-034 | **Data residency.** One EU region for everyone at launch, or a US region for US companies (some US buyers require it)? | No (column `organisations.data_region` reserved) | EU only (`eu-west-1`, D-194) |
| Q-035 | **Automated calls and texts to businesses per market** (US TCPA and the FCC's AI-voice ruling, A2P 10DLC, UK PECR / Ofcom, EU ePrivacy and national rules). Which markets allow D-077 calls and D-070 texts, with what wording and records? | Enabling calls or SMS in any market (M9.6, M9.7) | Off everywhere (D-127); email and shareable claim link only |
| Q-037 | **AI providers and models at launch**, per capability, and the embedding model and dimension | M7.2, M7.5 | D-184 and `docs/contracts/ai/routes-pilot.yaml`: shortlist only; approve stable model IDs, ordered per-capability routes, cost and latency limits, and D-134 data terms. Embeddings: choose a single model per index at M7.5; 1024 dimensions in `halfvec` is the default pending eval |
| Q-038 | **Product analytics** tool and consent model (EU cookie and tracking rules) | M14.2 | No client-side analytics SDK at launch; server-side, aggregate metrics only (`docs/features/reporting/README.md`) |
| Q-041 | **Status page and on-call alerting** | M14.4 | A hosted status page on `status.veryheard.com` and alerts to Gordon's phone; chosen at M14 |
| Q-042 | **IP ownership.** Which entity owns Veryheard's code, designs, brand and content, and how is existing work assigned to it? Gordon provides this after the Delaware registration (D-140) | Naming an IP owner in terms or notices (M14.6); contractor assignments (Q-018) | Development continues; nothing published names an IP owner |
| Q-005 | **SMS provider** for reaching businesses (case-link texts, claim codes by text) and STOP opt-outs. Customers never get SMS (D-094, D-095). Depends on Q-035 | M9.7 | No SMS until Q-035 allows it in a market; claim codes by work email or a voice code where allowed |
| Q-007 | **Firebase project for push.** Create a dedicated Veryheard Firebase project (FCM, APNs through FCM) | M25 native push; does not block M6.2 | New Veryheard Firebase project |
| Q-009 | **Languages at launch** beyond English | No | English only; every string in catalogues (D-031) |
| Q-011 | **Dark mode at launch?** | No | Light only; tokens ready for a Dark mode |
| Q-012 | **Attachment malware scanning**: which service and from when? | Before M14.6 go-live | Allow-listed types and sizes only; files marked `not_scanned` and shown with a caution to staff |
| Q-013 | **Claiming earlier cases**: when a customer verifies an email a company already knows from its email channel or the widget, may they add those conversations and cases to their app? | M15 | Customer-initiated, after verifying the same email; each company can switch it off |
| Q-014 | **Lifecycle defaults**: auto-close after `resolved` (7 days), reopen window (14 days), customer edit window (15 minutes) | No | The values in brackets |
| Q-015 | **Public support metric on company profiles** ("Replies in about …") | M15 | Only that metric, only with ≥ 20 qualifying conversations in 30 days; the company can hide it |
| Q-016 | **Legal before real customer data, for each launch market** (Q-032): privacy notice, terms for customers and companies, DPA for companies, sub-processor list (including AI providers), records of processing, DPIA for AI features and outreach, EU and UK representatives if needed, US state privacy laws (CCPA/CPRA and others), the EU AI Act transparency duties for chatbots, accessibility duties (European Accessibility Act), app-store privacy disclosures | First pilot with real data (M14.6) | Pilots use test data only |
| Q-017 | **Uganda** (last market): cross-border transfer rules and PDPO registration before Ugandan customers are accepted | Accepting Ugandan companies | Not offered in Uganda until answered |
| Q-018 | **IP assignment** with every contractor who writes code or designs (including the Flutter developer), to the owner named in Q-042 | Their first PR | No external contributions until signed |
| Q-019 | **WhatsApp route**: Meta Tech Provider (Embedded Signup) or a Business Solution Provider? Meta business verification takes weeks | M11.3 | Start Meta business verification early; decide by M11 |
| Q-022 | **Voice notes** in chats | No | Phase 2 |
| Q-029 | **Minimum age for a customer account** (13 in the US under COPPA; 13–16 in the EU; other markets differ) | M14.6 | 16 everywhere, asked once as "I'm 16 or older"; no date of birth stored |
| Q-043 | **Hand-off alerts outside the app.** Besides push and email (D-148), should Veryheard alert on-call staff by WhatsApp or SMS when a hand-off waits outside business hours? Needs staff phone numbers, templates and per-market rules (Q-035) | No | Push and email only |
| Q-044 | **Cases raised with companies not on Veryheard, after D-151.** Customers can still describe a problem with any business and Veryheard AI opens a waiting case and invites the business to claim (D-069, D-078, D-127). Under business-first, is this (a) kept as built, as a source of sales leads (businesses with customers already waiting), never promoted to consumers; (b) kept but moved out of the pilot to a later phase; or (c) removed, so the customer app reaches only companies on Veryheard? | No | **(a)**: kept as built and treated as a lead source for selling to companies; nothing invites consumers to use Veryheard for companies that are not on it; the pilot measures it (pilot question 8) |
| Q-031 | **Task details for field staff** (instructions, checklist, *I can't do it*) | M4.2 | Add `instructions text`, `checklist jsonb`, a `declined` status with reason, visible to the assignee only through the task |
| Q-045 | **Should customers see which AI agent answered?** For example "Veryheard AI for Fernway Market · Returns" | No | No: one voice per company, "Veryheard AI for <company>"; staff see the agent's name (D-153) |
| Q-046 | **Live customer-facing AI agents per plan** (D-158) | M11.10 (plan gating) | Growth 3, Scale 10, Enterprise by contract, trial 3, Starter none; Copilot does not count |
| Q-049 | **Disaster recovery targets — not account recovery** (D-167). If the production database or hosting failed badly (a provider outage, a bad migration, deleted data), how much recent data may be lost, and how long may Veryheard be down while it is restored? These targets decide how often backups run and what the quarterly restore drill must prove | No (the restore drill measures against the default) | At most 5 minutes of data lost (point-in-time recovery); service back within 4 hours; one company's data restored within 1 business day |
| Q-051 | **Which business systems first, and how deep** (D-177): Odoo, Salesforce, Zoho (CRM, Desk, Books) and SAP (S/4HANA, Business One) differ in APIs, partner programmes and cost | M18 work items | Connector framework first; then Salesforce and Odoo, then Zoho, then SAP (SAP needs its partner and certification path); read-only for all until a write action is decided |
| Q-055 | **Industry list** for company sign-up (A24, M1.10) and profiles (M2): which industries, in what order, with what names? Industry also picks A00 step 4's suggested case types | M1.10 seed (non-blocking: the default is seeded and can be changed by migration) | Retail and e-commerce; Distribution and wholesale; Logistics and delivery; Field services and repairs; Solar and energy; Telecoms and internet; Utilities; Banking, savings and mobile money; Insurance; Healthcare and clinics; Education; Hospitality and travel; Real estate and property; Automotive; Professional services; Government and public services; Other |
| Q-056 | **GitHub plan for branch protection.** Branch protection and rulesets on the private repository `Gilles00/veryheard` need GitHub Pro (or an organisation on Team); GitHub Free answers 403. When does the account move to a paid plan? | M0.10 step 2 (branch protection on `main` and `develop`) | Not upgraded (Gordon, 2026-12-05): no branch protection; the agent guard on the Mac and Gordon's approval of every merge are the only barriers. On upgrade, protect `main` and `develop` at once: pull request required (0 approvals), `ci-ok` required, no force-push or deletion, enforced for admins |
| Q-052 | **Features for business (B2B) customers** (D-178) | M26 work items | Business customer profile with its name, sites and supplier account numbers; colleagues invited to it; cases shared with colleagues, each case still owned by one person; roles in the business (requester, approver, viewer); supplier account and contract tier shown on the case (from D-177 integrations where connected); bulk and recurring requests; case history export and a simple report per supplier; invoices and quotes shown read-only where the supplier's system is connected. No payments in the app (D-132) |
| Q-057 | **Company sign-ups per IP prefix.** Raise the limit of 3 company sign-ups a day per IP prefix (`docs/features/trust-and-safety/README.md`)? Launch events, shared offices and mobile networks behind carrier-grade NAT put many business owners on one address, so the 4th sign-up from such a network would be refused for the day during a campaign. The limits per email (3) and per device (3) and Turnstile stay | No (applied by M1.10) | 3 a day per IP prefix; recommended: 20 |
| Q-058 | **Temporary objects for request roles.** Postgres lets PUBLIC create temporary tables and types; revoke `TEMPORARY` on the database from PUBLIC and grant it back only to the Supabase roles that need it? M0.3 already protects the definer functions without it (D-199 point 6); this would be a second layer, with the risk that a Supabase service relies on temporary tables | No | Leave Supabase's default; revisit with M1.2b's review of Supabase defaults |

## Answered

| ID | Answer |
|---|---|
| Q-002 | D-062 (brand Veryheard, `veryheard.com`) |
| Q-003 | **D-117** (global markets first, Uganda last) |
| Q-004 | **D-118** (Stripe) |
| Q-053 | **D-180** (Phase 1: Anthropic, OpenAI and Google Gemini API keys at fixed hosts; Veryheard picks the model; cloud platforms with Enterprise in Phase 2) |
| Q-054 | **D-180** (no fee for calls on a company's own keys) |
| Q-006 | Replaced by Q-040 (email provider, now global) |
| Q-039 | **D-182** (Sentry with the US data storage location) |
| Q-040 | **D-183** (Brevo sends every email; Cloudflare Email Routing receives mail for the role addresses) |
| Q-008, Q-020 | D-102 (staff use the Veryheard app in work mode) |
| Q-010 | D-063 (minimal monochrome design) |
| Q-023 | D-073 (Veryheard AI in the first release) |
| Q-024 | D-078 (listed unclaimed companies) |
| Q-025 | D-074 (several AI providers) |
| Q-026 | D-075 (online lookup first) |
| Q-027 | D-076, D-105 (7-day trial) |
| Q-028 | D-079 (English only for now) |
| Q-021 | **D-170** (companies sign up on their own from the pilot; claiming is a step inside sign-up) |
| Q-048 | **D-172** (passkeys on in production) |
| Q-050 | **D-173** (recovery at once after an email code; only a sole owner waits 24 hours) |
| Q-047 | **D-160** (Case assistant, Knowledge curator and QA reviewer ship in the pilot) |
| Q-030 | **D-150** (reply drafts and summaries ship in the pilot with the company AI agent; the rest of staff assist stays M17) |
| Q-033 | **D-140** (Delaware company; registration under way) |
| Q-036 | **D-141** (Flutter app in this repository) |
