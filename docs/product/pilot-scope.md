# Pilot scope: what ships in the first release

The first release is **Phase 1** of the roadmap (`docs/delivery/roadmap/README.md`, M0–M14), launched with
pilot companies in the first markets (D-117, Q-032), which sign up themselves or are invited (D-170), and open to
customers anywhere.

## In the first release

| Area | What ships | Milestones |
|---|---|---|
| Customer app (web PWA, works in phone browsers and from the Home Screen; the Flutter iOS/Android app follows in Phase 2, D-176) | Home with Veryheard AI (text, photo, voice), the Dock, Inbox (Chats · Cases), company profiles, links and QR codes, chat with companies, cases with progress and honest ETAs, information requests, resolution confirm / dispute, reopen, ratings, notifications, account, privacy and data rights, try before sign-in | M1–M9, M14 |
| Staff on phones (work mode in the web app; in the Flutter app from Phase 2) | Chats, Cases, Tasks, availability, push | M4, M6 |
| Company workspace | Setup (with Ask AI), dashboard, inbox, cases, tasks, queues and routing, workflows, SLAs and escalations, customers, team and access, channels (link, QR, widget, WhatsApp), public profile and verification request, billing, settings, audit | M1–M5, M10–M13 |
| Veryheard AI for companies | Company knowledge (articles, website and file imports), AI answers to customers in app chats, the widget and WhatsApp with agent review (*Approve first* by default, *Answer, then review* by choice), automatic hand-off to a person with alerts, analysis of every incoming message (D-146–D-150); a team of AI agents (D-153–D-160); companies' own AI provider keys for when AI credits run out (D-179) | M11 |
| Companies not on Veryheard | Unclaimed profiles, email outreach, shareable claim link, claim with a code, listing in search; calls and texts only where legally cleared (D-127) | M9 |
| Billing | Stripe subscriptions, trial, seats, AI credits, tax, invoices, Customer Portal | M12 |
| Platform console | Organisations, verification, claims, safety, support access, flags, plans, AI governance, usage, audit | M13 |
| Security and privacy | Everything in `docs/architecture/security-architecture.md` §4 before go-live; pen test; restore drill | M0–M14 |

## Not in the first release

Accounting, payroll, order fulfilment, banking, payments between customers and companies, a customer social
network, contact scraping, advertising, public ratings or reputation scores, automated BPO contracting,
cross-company case routing, autonomous AI actions (D-006; Veryheard AI drafts, the customer confirms, D-072; for
companies, AI answers only under agent review and hand-offs are its only own actions, D-147, D-148), AI actions in a
company's own systems (orders, refunds, bookings). Veryheard links to specialised systems through
integrations instead.

Also later: directory browsing and pins (M15), analytics beyond the dashboard (M16), knowledge-linked macros and
the case companion answering from knowledge (M17), email channel and public API (M18), other languages and data-residency regions
(M19), BPO (M20–M23).

## 10. Questions the pilots must answer

1. Do consumers value a universal case history enough to return on their own, or do they mostly use company links?
   (Either way, we promote to companies only, D-151.)
2. Will companies pay for resolution accountability when they already use WhatsApp? What baseline can we measure?
3. How many cases need cross-department work, and which stages cause the delays?
4. What share of agents and collaborators really need full paid seats?
5. Will BPOs pay for multi-client management, or do their clients control the purchase?
6. Does verified company identity reduce impersonation fear and increase completed contact?

Pilot verticals: businesses with post-sale support and internal handoffs: retail / e-commerce, distribution and
logistics, field services, solar installation. One vertical at a time.
7. Do customers in different markets trust an AI front door to reach companies, and which share of cases
   start from Home?
8. How many unclaimed companies claim within 30 days without calls or texts (D-127), and do those waiting cases
   help sell to them (Q-044)?
9. What share of customer messages can Veryheard AI answer from a company's knowledge, how often do agents
   change its drafts, and do companies move to *Answer, then review*?
10. Do pilot companies put their Veryheard link on their touchpoints (D-151), which touchpoints bring the most
    customers, and what share of each company's support comes through Veryheard after 30 and 90 days?
