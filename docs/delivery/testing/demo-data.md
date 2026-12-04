# Demo and seed data (D-152)

Veryheard is built for global markets (D-117), so every piece of made-up data looks like those markets. This file
is the single source for demo data. Use it for:

- the dev database (`pnpm db:seed-users`, M1.8) and CI fixtures (`supabase/seed.sql`);
- front-end mock data (component stories, mocked API responses, empty-state previews, the widget demo page);
- Figma sample data (`docs/design/figma-index/figma-brief.md` §13), screenshots, store listings and sales demos;
- AI test sets and knowledge fixtures (`ai-evals.md`);
- examples in docs, the API contract and copy.

## Rules

1. **Launch markets only.** Names, places, phone numbers, currencies, time zones, addresses and businesses come from
   the launch markets (Q-032 **DEFAULT**: United States, United Kingdom, Ireland, Canada, Australia). No Ugandan
   names, places, phone numbers, UGX amounts or Uganda-only services (mobile money, boda bodas). Uganda appears only
   where a test checks the Uganda market itself, for example that a disabled market is refused (Q-017).
2. **Several markets at once.** Seeds always mix at least three countries, currencies and time zones, so per-market
   settings, currency formatting, business hours across time zones and local date formats are exercised every run.
3. **Can never reach a real person.** Emails use `.test` domains (`@veryheard.test`, `@fernway.test`). Phone
   numbers use reserved fiction ranges: US and Canada `555-01xx` (for example `+1 206 555 0142`), UK Ofcom drama
   numbers (`+44 161 496 0xxx`, `+44 7700 900xxx`), Australia ACMA fiction numbers (`+61 2 5550 xxxx`,
   `+61 491 570 xxx`). For a market with no reserved range (Ireland), use the SMS and voice providers' test numbers.
   Customers have no phone number at all (D-095).
4. **Made-up businesses only.** No real brands, chains or recognisable companies, in seeds or screenshots.
5. **Realistic, not lorem ipsum.** Plausible products, cases and replies for each company's industry.
6. **Diverse names**, as found across the launch markets.

## Companies

| Company | Handle / case prefix | Country, city | Currency | Time zone | Status | Use for |
|---|---|---|---|---|---|---|
| Fernway Market (grocery, in store and delivery) | `fernway` / FWM | United States, Seattle, WA | USD | America/Los_Angeles | Verified | J1, most screens, AI agent and knowledge (returns, delivery slots, substitutions) |
| Brightfield Solar (solar installation and service) | `brightfield` / BFS | United Kingdom, Manchester | GBP | Europe/London | Verified | J2: technician visit, info request, field tasks |
| Parcelwise Couriers | `parcelwise` / PWC | Australia, Melbourne | AUD | Australia/Melbourne | Joined, not verified | J3, unverified states |
| Okanagan Valley Orchard Growers & Farm Supplies Cooperative | `okanaganorchards` / OVO | Canada, Kelowna, BC | CAD | America/Vancouver | Verified | Long-name truncation |
| Quayside Hardware | none (unclaimed) / QSH | Ireland, Dublin | EUR | Europe/Dublin | Not on Veryheard | Cases for companies not on Veryheard, outreach, claiming (D-069, D-100) |

Business phones: Fernway `+1 206 555 0142`, Brightfield `+44 161 496 0123`, Parcelwise `+61 3 5550 2210`,
Okanagan `+1 250 555 0175`, Quayside a provider test number. Websites and work-email domains: `fernway.test`,
`brightfield.test`, `parcelwise.test`, `okanaganorchards.test`; Quayside's main claim path is the phone code; the work-email variant of the claim screen uses `quayside.test`.
Fernway branches: Ballard, Capitol Hill (case `FWM-1042`'s store) and Queen Anne, all in Seattle; delivery areas use
Seattle neighbourhoods. Quayside branches: Ringsend and Phibsborough, Dublin. Fernway's legal name is
"Fernway Market LLC"; its time zone shows as `America/Los_Angeles`.

## People

| Person | Where | Role in demos |
|---|---|---|
| Maya Chen | Toronto, Canada | Main customer (Home greeting "Good morning, Maya", J1, J2) |
| Liam O'Connor | Dublin, Ireland | Customer who raises a case with Quayside Hardware |
| Priya Nair | Sydney, Australia | Customer of Parcelwise; time-zone and late-night cases |
| Daniel Okafor | London, United Kingdom | Brightfield customer waiting on a technician visit |
| Sam Rivera | Seattle, United States | Customer and also a Fernway agent (D-028) |
| Grace Kim | Fernway, agent | Agent in most chats (Grace K.) |
| Ruth Novak | Fernway, owner and admin | Settings, team, billing (Ruth N.) |
| Daniel Moreno | Fernway, supervisor | Dashboard, escalations, approvals (Daniel M.) |
| Peter Murphy, Sarah Kaplan | Fernway, agents | Queues and routing (Peter M., Sarah K.) |
| Joseph Kowalski | Fernway, delivery driver | Collaborator with tasks in the app (Joseph K.) |
| Sarah Ahmed | Fernway, finance | Billing and exports (Sarah A.) |
| Aisha Rahman, Peter Walsh, Brenda Lopez, Noah Bennett, Jonah Price | Fernway customers | Inbox and case lists |
| Declan Byrne | Quayside Hardware, owner | Claims the business (`declan@quayside.test`) |
| Joel | Brightfield technician | Collaborator with field tasks |

Dev and CI accounts: `customer1@veryheard.test` (Maya), `customer2@veryheard.test` (Liam),
`customer3@veryheard.test` (Priya), `customer4@veryheard.test` (Daniel); company roles as `<role>@fernway.test` and
`<role>@brightfield.test`; `platform@veryheard.test` for platform staff.

## Sample content

- Cases: `FWM-1042` "Missing item: oat milk, 6-pack"; `BFS-311` "Inverter showing a fault light"; `PWC-208` "Parcel
  marked delivered but not received"; `QSH-1001` "Cordless drill stopped working after a week".
- Money: `USD 39.00`, `GBP 1,250.00`, `AUD 18.95`, `CAD 64.00`, `EUR 89.50`.
- Dates and times shown in each viewer's own locale and time zone; business hours in the company's time zone.
