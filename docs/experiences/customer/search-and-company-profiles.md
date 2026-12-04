# Search and company profiles

Rules: `docs/features/companies-and-claims/README.md`, `docs/features/maps-and-location/README.md`.
Search lives in the Dock (D-090, D-097).

## Discover and companies (Discover tab removed by D-081)

**C20 Discover — removed (D-081, 2026-11-24).** Frames are in 90 Archive. Help tiles moved to Home as quick starts;
categories stay as chips in C21; "Your companies" stays in C11 before typing. The original brief follows for reference.
**C20 Discover (archived)** — P0 (rails 1–3), P1 (rails 4–5). A curated feed, not a directory (D-066). Header as every tab (D-067):
large title with the scan action, then the search field (opens C11). No location chip or place names (D-067). Then rails, each with a 16 px title and a "See all" link
(D-080; no subtitle lines): (1) **Your companies**: logo tiles, pinned then recent, caption shows "1 open case" or
"Action needed" in orange; (2) **What do you need help with?**: six problem-first tiles (missing or wrong order,
delivery, refund or billing, repair, card or account, something else) that open results scoped to companies
handling that case type; (3) **Browse by category**: one-row icon tiles (48 tall), horizontally scrolling; (4) **Most contacted this
week**: company cards in stacked columns; (5) **Verified near you** ("Closest first"): 3-column logo grid with distance. Trust
signals replace ratings (D-006): verified badge, typical reply time (Q-015 rule), open now, distance. Never shows
companies that have not joined (D-005). Sizes follow docs/design/figma-index/screen-inventory.md "One size scale": 64 px logo tiles, 48 px
logos in cards and rows, 56 px help tiles.

**C21 Search results** — P0 (D-097). Thumb-first: a small title bar ("Results for "solar"", back), scope tabs (All ·
Companies · Chats · Cases, with counts) at the top; the list; then one horizontally scrolling row of filter chips just
above the Dock, which keeps the query (✕ closes search, tapping the field edits it). Filter chips: toggle chips (Verified, Open now) switch instantly; dropdown chips (Sort, Area — "Nearby" by
default, Category) open a small sheet with a "Show N companies" button. No full filter form. Company rows show logo, name,
verified badge, category · area · distance, and trust signals. Companies not on Veryheard yet (D-078) appear
after claimed ones of equal relevance: initials, no signals, `UnclaimedBadge`; under the list, "Can't find the
business?" → *Ask Veryheard AI*. Also: category results (from a category or a
help tile) and a no-results state: "Not on Veryheard yet — Veryheard AI can still find "bike repair Fremont" and get your case to them" with *Ask Veryheard AI*, then categories.

**C22 Scan a code** — P0. Camera viewfinder with `QrScannerFrame`, torch toggle, "Enter a link instead". States:
camera permission primer, permission denied (how to enable), unknown code ("This code isn't a Veryheard
company code").

**C23 Company profile** — P0 (metrics and pin P1). Header: logo, public name, verified badge with scope line
("Verified business · phone, website and premises checked", D-101) or neutral "Not verified yet" note, handle,
industry. Open now / closed with today's hours and full week on tap. Description. "Replies in about 1 h"
(P1, only when the data supports it, Q-015). Branches (expandable list). "Get help with": the public case types as the same two-column help tiles
as Discover, each opening a new conversation on that topic. Other official channels (only those the company verified). Actions: `Message` (primary), `Pin`
(P1), `Share`, more menu (Report this company, Block). States: company not accepting messages (no `Message`,
explanation), suspended company ("This business isn't available on Veryheard."), blocked by me, **not on Veryheard
yet** (D-069: initials, `UnclaimedBadge` "· added by customers", category and area, the customer's own case, "Know
someone at <company>? … Share claim link"; no Message, hours, reply time or other customers' cases); **from search**
(D-078: the same without "Your case", plus *Report a problem to them*).

**C24 What "verified" means** — P0 for the sheet layout, used from P1 when badges launch. Plain explanation of
what Veryheard checked for this company and when, what verification does not mean, and `Report a fake`.

**C25 Report a company** — P0. Reasons (pretending to be another business, scam or fraud, abusive messages,
something else), details, optional screenshots, submit → reference number ("Report PR-20431 received").

## Web only

**C90 Public company page** — P0. The logged-out page for `veryheard.com/c/<handle>` (QR codes land here on web):
C23 content, `Message Fernway` (→ sign in), app store badges, and "Open in app" on phones. Must look good when
shared as a link (title, description, logo preview image). Desktop (D-098): top bar (Veryheard, *Get the app*, *Sign in*),
the profile in a 680 px column, and a side card "Follow your case on your phone" with a QR code to this page, store
buttons and "Or keep going here: everything works in the browser".

**C91 Open in app / install** — P0. Mobile web banner "Open in the Veryheard app" (only when relevant) and the PWA
install sheet; the iPhone variant explains Add to Home Screen for notifications.

**C92 Cookie notice** — P0 only if non-essential cookies are used; otherwise not needed.

## API used

`GET /v1/search`, `GET /v1/companies/{handle}` (works signed out), `POST /v1/companies/{org_id}/block`,
`POST /v1/reports`, `GET /v1/public/companies/{handle}` (public page and share previews).
