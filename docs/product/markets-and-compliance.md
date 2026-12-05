# Markets and compliance

Veryheard launches globally, English first, Uganda last (D-117). Everything that differs by market is
**configuration** (`app.market_settings`, console S13 → Markets & localisation), never code.

## 1. Launch markets (Q-032, DEFAULT)

United States, United Kingdom, Ireland, Canada, Australia for companies; customers anywhere. EU/EEA companies
are welcome from launch if the legal review (Q-016) covers them. Uganda is the last market (Q-017).

## 2. What each market configures

| Setting | Example | Used by |
|---|---|---|
| Currency and Stripe prices | USD, GBP, EUR | Billing (M12) |
| Tax | Stripe Tax registrations; VAT/GST display; tax-id collection | Checkout, invoices |
| Phone formatting and SMS sender rules | E.164, national display (libphonenumber) | Business contacts, outreach |
| Outreach switches | `outreach_email_enabled`, `outreach_calls_enabled`, `outreach_sms_enabled` (D-127), business hours, holidays | `jobs.outreach` |
| High-risk business categories | Banks, credit unions, payment and money-transfer providers, telcos, utilities, government, health providers | Claims (D-100), verification (D-101) |
| Minimum customer age | 16 **DEFAULT** (Q-029) | Sign-up |
| Legal documents | Terms, privacy notice, DPA versions per market and language | Sign-up, company onboarding |
| Emergency and safety numbers | Shown in Help and safety | C60 |
| App-store availability | Countries where the apps are listed | Store listings |
| Data region | `eu` (D-125, Q-034) | Organisation creation |

## 3. Legal map (to confirm with lawyers; not legal advice)

| Area | Applies because | What the product already does | Open |
|---|---|---|---|
| Privacy: GDPR, UK GDPR | EU/UK customers and staff | Minimum data (D-095), EU hosting, rights in the app, processors with DPAs, records of processing, DPIA for AI and outreach | Lawful basis per data category, EU/UK representative (Q-016) |
| Privacy: US state laws (CCPA/CPRA and others) | US customers | Notice at collection, no sale or sharing for ads, deletion and access in the app | Final notices (Q-016) |
| Children: COPPA and EU age of consent | Consumer app | Age gate "I'm 16 or older", no date of birth stored | Q-029 |
| AI transparency: EU AI Act (chatbots), consumer-protection rules | Veryheard AI talks to the public | Always labelled "Veryheard AI · AI assistant" (D-096), disclosure line in every chat (D-072), no pretend-human calls | Wording review |
| Telemarketing and messaging: TCPA (US, incl. AI voices), A2P 10DLC, PECR (UK), ePrivacy (EU) | Calls and texts to businesses (D-070, D-077) | Off by default (D-127); caps, hours, opt-outs, disclosure | Q-035 |
| Accessibility: European Accessibility Act, ADA expectations | Consumer service | WCAG 2.2 AA target (D-044) | Accessibility statement |
| Payments: PCI DSS | Card payments | Stripe Checkout and Portal only; SAQ A scope | Entity: Delaware company (D-140) |
| Tax on digital services | SaaS sold internationally | Stripe Tax | Registrations per market (Q-032) |
| App stores | iOS and Android apps | In-app account deletion, Sign in with Apple, privacy labels, no in-app selling (D-132) | — |
| Consumer contracts and defamation | Public profiles of companies that never joined | No case content or counts shown, listing only after confirmation, report and removal flow (D-078) | Review per market |

## 4. Before the first real data in a market (gate in M14)

Privacy notice, terms (customers, companies), DPA, sub-processor list (Supabase, Vercel, Cloudflare,
Stripe, Google, Brevo for email (D-183), push, AI providers, Sentry in the US region (D-182)), cookie/consent behaviour, records of processing, DPIA,
age gate, accessibility statement, security contact, data-breach procedure, store disclosures — all
approved for that market.
