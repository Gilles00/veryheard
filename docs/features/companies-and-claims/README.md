# Companies and claims

Business profiles, links and QR codes, verification, companies that are not on Veryheard yet, outreach and
claiming (D-005, D-069–D-071, D-077, D-078, D-100, D-101, D-127). Workspace screens A13, A20–A22; console S03,
S14.

## Business profiles and handles

- One `business_profile` per company: handle (unique, lowercase, 3–30 characters, letters, digits and
  hyphens), public name, logo, description, industry, website, support hours, public channels, welcome
  message, `accepts_conversations`.
- Handles reject reserved and misleading words ("verified", "official", "veryheard", "support",
  "admin") and lookalikes of verified brands; changing a handle keeps a redirect from the old one for 90 days.
- Identity changes (name, address, phone, website) trigger re-verification; companies can never set "verified".
- A suspended company's page says it is unavailable and offers no *Message*.
- Locations: branches have an address chosen through Google Places autocomplete or typed manually; only
  `place_id` and the address text are stored (D-119).

## Links and QR codes

`veryheard.com/c/<handle>?src=<tag>`: each `org_link` has a label and a source tag so the company sees which
poster or counter brought customers. A00b produces an A4 poster and an A6 counter card PDF per link. One URL
works everywhere: Universal Links / App Links open the app when installed, otherwise the web app.

## Reach us on Veryheard: how companies send their customers (D-151)

Customers mainly arrive because the company tells them to reach it on Veryheard. Setup step 5 (A00) is
therefore the company's **Reach us on Veryheard kit**: everything it needs to put Veryheard wherever its
customers already look for help. Every item carries its own `org_link` (label + `source_tag`), so the company
sees how many customers each touchpoint brought and what share of its support now comes through Veryheard.

| Touchpoint | What the kit gives | Pilot |
|---|---|---|
| Short link | `veryheard.com/c/<handle>`, copy and share | Yes |
| Shop counter, premises, vehicles | QR poster (A4) and counter card (A6) PDFs (A00b): "Need help? Chat with <company> on Veryheard" | Yes |
| Website | Chat widget snippet (G01–G05) and a *Get support on Veryheard* button / badge (HTML snippet, black or white) | Yes |
| Contact or help page | Ready-written paragraph and link ("For the fastest help, message us on Veryheard…") | Yes **DEFAULT** |
| Receipts, invoices, delivery notes, packaging | One-line footer text with the short link, plus a small QR image (PNG/SVG) | Yes **DEFAULT** |
| Emails | Email-signature snippet and a line for order and service emails | Yes **DEFAULT** |
| WhatsApp, when not connected as a channel (`docs/features/channels/`) | Away-message and greeting text pointing to the Veryheard link | Yes **DEFAULT** |
| Phone line | A short script for the phone menu or hold message ("…or chat with us any time on Veryheard") | Yes **DEFAULT** |
| Social profiles | Bio link and a square post image with the QR code | Phase 2 **DEFAULT** |
| Announcing it | An email/SMS text the company sends to its own customer list from its own tools ("You can now reach us on Veryheard") | Phase 2 **DEFAULT** |

Rules: the kit only produces material the company publishes itself; Veryheard never messages a company's
customer list (D-095, consent stays the company's). Text and images use the company's name and the Veryheard
mark in black and white (D-063); no claims the company has not earned (no Verified wording until S03). The
workspace dashboard shows arrivals per touchpoint and the share of new conversations that came through
Veryheard links, the widget and connected channels.

## Verification without business registers (D-101)

A trust reviewer grants the Verified badge from what Veryheard can check itself: the phone number (a code by
text or call where allowed), the website (DNS TXT record or a work-email code at that domain) and the premises
(a short unedited video; a live video call for high-risk categories). A supporting document may help but is
never required. The badge's scope line says what was checked. High-risk categories need a second reviewer.

## Companies not on Veryheard

`submit_intake` calls `private.create_unclaimed_org` when the customer confirmed a company that matched nothing:

- An `organisations` row with `claim_status = 'unclaimed'`, `origin = 'customer_report'`, `status = 'onboarding'`,
  no members; a `business_profiles` row with the public name, industry and area the customer confirmed; the
  starter case types, workflow and SLA every new organisation gets (docs/features/service-levels/README.md); a case-number prefix made
  from the name (`BWH`).
- **Contacts (D-075)**: the AI looks up the business's **published** contacts first (business listings, the
  company's own website or social pages) through the search tool, and shows each with its source. Contacts the
  customer gives are the **fallback**: used when nothing is found online, when the found number fails the call
  (§3.2), or when the customer says the found one is wrong. All land in `company_contact_points` with `source`
  (`public_web` or `customer`), `source_url` and a verification state.
- One lookup per intake, for the one business the customer named. No bulk collection and no listings built from
  scraping (docs/product/pilot-scope.md and D-005 still hold).
- **Deduplication first**: `private.find_company_match` compares the normalised name, area and contact values
  with existing organisations (claimed or not). A strong match is shown to the customer as the match card; the
  system never creates a second profile for the same phone or email.
- Only **businesses and organisations**. The AI does not look up, call or create profiles for private individuals;
  it explains that Veryheard is for reaching businesses and points to the right help.

**Who can find an unclaimed profile (D-078, amending D-069 and D-005)**:

- Until its number is confirmed by a verification call (or a trust reviewer approves it), the profile is private:
  only customers with a case see it, and the AI still matches it when someone names the same company.
- Once confirmed, it is **listed**: search and category results show it to every customer, labelled "Not on
  Veryheard yet" and ranked after claimed companies of equal relevance. The name and category come from the
  confirmed listing, not from a customer's free text.
- A listed profile shows name, category, area and distance only: no contact details, no number of cases, no case
  content and no reply time (D-006). It never appears in Home quick starts or other curated lists, and its web page carries `noindex`.
- Trust reviewers can unlist, merge or remove a profile in S14; "Report this profile" feeds the same queue.

## Reaching the company (amended by D-127)
>
> **Rule (D-127): calls and texts are off in every market until legal sign-off (Q-035).** Until a market
> is switched on, step 1 (call) and step 4 (SMS) below are skipped; the `outreach` job sends the case-link
> **email** to a published business email address (same content rules, same caps: at most 3 notices per
> address in 30 days, opt-out link in every email), and the customer's case shows *Share claim link* so they
> can send it to someone at the business themselves. Market switches: `docs/features/platform-governance/README.md`.

The case is created in state `pending_company` (docs/features/cases/README.md). No SLA clocks run; nothing is visible to anyone at
the company. The `outreach` job then works through the company's phone numbers, best source first:

1. **Verification call** by the Veryheard AI voice agent, in business hours (Mon–Sat 08:00–18:00 local, not public
   holidays **DEFAULT**), the first within 2 hours of the case or the next business morning.
2. **Script** (English only for now, D-079):
   - "Hello, this is Veryheard, an automated assistant calling for Veryheard. Is this Quayside Hardware in Dublin?"
   - If yes: "A customer has sent Quayside Hardware a case on Veryheard about a product problem. To read it and reply,
     claim your free business profile on Veryheard. I'll send the link by SMS to this number now. Is that okay?"
   - If they ask for details: "To protect the customer's privacy, you'll see the case once you claim your profile.
     The link explains how." It never gives the customer's name or case text, never threatens, and never
     says the case will be published.
   - Always offered: "Say stop, or press 9, and Veryheard won't call or text this number again."
3. **Outcome** (stored in `outreach_calls`, shown to the customer in their words):

   | Outcome | What happens next |
   |---|---|
   | `confirmed` | Number marked `verified_by_call`; case-link SMS sent within a minute |
   | `wrong_business` | Number marked `wrong_number` (and opted out); next number tried; the customer is asked for theirs if none is left |
   | `no_answer`, `voicemail`, `busy` | Up to 2 more attempts on later business days; if still unanswered, the case-link SMS goes anyway, written so a wrong recipient can reply WRONG |
   | `callback_requested` | One call at the time they gave, inside business hours |
   | `declined`, `opted_out` | Number added to `notice_opt_outs`; the customer is told the business asked not to be contacted, with *Other ways to reach them* |
   | `failed` (provider error) | Retried on the next voice provider (D-074) |

4. **Case-link SMS** (and email when one is known): "Following our call: a customer has sent Quayside Hardware a case
   on Veryheard. Claim your free business profile to read it and reply: veryheard.com/claim/<token>. Reply STOP to
   opt out." No customer name or case text.
5. **Reminders** if not claimed: SMS on day 3, one reminder call on day 7, then stop.

Limits **DEFAULT**: at most 3 calls and 3 SMS to one number in 30 days, whatever the number of cases; cases for
the same company are batched into one call and one SMS. A number in `notice_opt_outs` is never called or texted
again. Each notice carries its own token: 32 random bytes, stored hashed, valid 30 days. The voice agent has two
tools only — `record_outcome` and `request_sms` — and cannot read or change anything else.

## Company sign-up (D-170)

Any business can create its company account at `work.veryheard.com/sign-up`; Veryheard invitations (S02) remain
for pilots and enterprise deals. Screens: `docs/experiences/company-workspace/onboarding-claim-and-ask-ai.md`.

1. **A23 Your account**: *Continue with Google*, *Continue with Apple*, or work email
   with a password (or an email code). Turnstile; at most 3 sign-ups a day per email, device and IP prefix
   **DEFAULT**. The email is verified before step 2.
2. **A24 Your business** (D-174): business name, country, **business address** (Google Places autocomplete or typed;
   becomes the first branch), **business phone** (required; on the profile only if the company chooses), industry, your
   role, website (optional). Handle rules apply (no reserved words, no lookalikes of verified companies).
3. **A25 Is this your business?** `find_company_match` (the same matching as `submit_intake` deduplication) searches every organisation by name, area,
   website domain and phone:
   - **An unclaimed profile matches** (customers created it, D-069): it shows name, area and "N customers waiting"
     (no details). *This is my business* runs the ownership check below (A21) and takes the profile over with its
     waiting cases (A22). *Not mine* continues to a new profile.
   - **A profile with an owner matches**: "<company> is already on Veryheard. Ask its owner or an admin to invite you."
     with *This isn't right*, which reports it and follows the freeze rules (safeguards below). Sign-up stops.
   - **Nothing matches**: a new organisation and profile are created (`claim_status = 'claimed'`,
     `origin = 'self_signup'`, `status = 'onboarding'`), the person becomes Owner.
4. **Two-step sign-in** for the owner (A54, D-164), then **A00 setup** for a new company or **A22** after a takeover.
5. The **7-day trial** starts when the company account is created or the takeover completes (D-105 as amended).
6. A new company is **not verified**: chats show the unverified notice until the Verified badge (D-101); banks,
   SACCOs, mobile money, telcos, utilities and government offices can sign up but reply only after verification
   (S03) **DEFAULT**.

## Taking over a profile customers created (the claim, now inside sign-up)

Since D-170 the claim is not a separate journey: it is A25's *This is my business* path, and the claim link below
opens sign-up with the profile already chosen, so the ownership check follows the account step directly.

1. **A20 landing** (`work.veryheard.com/claim/<token>`, reached from `veryheard.com/claim/<token>`): company name,
   initials, "We called you earlier about a customer's case", "N cases waiting" with case-type labels and dates
   only, three steps (create your account · confirm it's your business · read and reply), *Sign up and reply* and
   *This isn't my business* (records a wrong-contact report and stops calls and texts to that number). "You'll see
   the customer's details once you've claimed <company>."
2. **Account**: A23 (D-170), or sign-in for someone who already has an account. The new owner sets up two-step
   sign-in (A54, D-164) before the workspace opens.
3. **A21 choose how to confirm**: *Text +1 206 *** 0177* (the number confirmed on the verification call, D-077) or
   *Email my work address*: an address at the domain of the website on the listing (`daniel@bwinohardware.co.ug`).
   The email option appears only when the listing has a website; the domain comes from the business lookup or the
   customer's report, never from the claimant, and free-mail domains (gmail.com, yahoo.com, outlook.com…) never
   count **DEFAULT**. "Can't use either? Get help" opens a conversation with Veryheard support.
4. **A21 code and role**: the 6-digit code (valid 10 minutes, 5 tries **DEFAULT**), the claimant's role (free text;
   Owner, Manager, Staff suggested), "By claiming, you confirm you can act for <company>", *Claim <company>*. No
   registration number and no documents.
5. **A22 you're in**: "<company> is yours", the waiting cases, *Read and reply* (workspace inbox) and *Add your
   logo and opening hours*; "Customers see <company> without the Verified badge until Veryheard checks your
   business."
6. **On claim** (`submit_claim` → `complete_claim`, one transaction): `claim_status = 'claimed'`,
   `status = 'active'`, the claimant becomes Owner, the organisation enters A00 with the profile prefilled,
   `pending_company` cases move to `new` with `received_at` = claim time, the D-008 shares the customers agreed to
   at Send case are written to `contact_shares`, and each customer is notified ("Quayside Hardware joined Veryheard
   and can now see your case").
7. **Safeguards (D-100, DEFAULT)**: one active claim per company; a second claim on a claimed company, or a
   customer's "This isn't the real business" report, freezes the profile (`claim_status = 'claim_pending'`,
   replies paused) until a trust reviewer decides in S14; banks, SACCOs, mobile money, telcos, utilities and
   government offices cannot claim this way and go through verification (S03); an unverified company replies only
   to customers who contacted it, and its chats show "Veryheard hasn't checked this business yet. Never send money
   or PINs."
8. **Plan (D-076, D-105, D-170)**: a **7-day free trial** starts when the takeover completes. After it, without a paid plan, the company can
   still read and reply to the cases that reached it through claims **DEFAULT**, so waiting customers are never cut
   off; everything else needs a plan.
9. **Claimed is not verified.** The Verified badge still needs the normal verification (S03).

## What customers see while the company has not joined

- **Chat with the company** (C30 waiting): header shows initials and `UnclaimedBadge` ("Not on Veryheard yet");
  a neutral banner explains that anything sent is added to the case and reaches them when they join. The
  customer's messages show one tick (sent to Veryheard), never "delivered".
- **Case** (C41 waiting): status pill "Waiting for company"; `JoinTracker` instead of the progress bar (case
  written → number checked by phone → link sent → they join → they reply); activity lists each call and notice;
  actions *Other ways to reach them* (the company's known contacts, plus a reminder that the customer can still
  visit or call) and *Withdraw case*.
- **Profile** (C23 unclaimed, for a customer with a case): name, category, area, "Not on Veryheard yet · added by
  customers", the customer's own case, and "Know someone at <company>? Share this profile so they can claim it" (*Share claim link*). No
  Message button, no hours, no reply time, no verified badge, no other customers' cases.
- **Found in search by another customer** (C21, C23 from search, D-078): the result row shows initials,
  category, area, distance and "Not on Veryheard yet", after claimed companies of equal relevance. The profile
  offers *Report a problem to them*, which opens Veryheard AI with the company already chosen ("You're reporting a
  problem with Quayside Hardware… What happened?"); the new case joins the same profile and the same outreach (no extra
  calls beyond the limits in §3.2).
- Customer follow-ups **DEFAULT**: a notification when the company joins; at 14 days without a claim, "<company>
  hasn't joined yet" with the options above; at 60 days the case closes with reason `company_not_joined` and the
  customer is told. The customer can withdraw any time.
