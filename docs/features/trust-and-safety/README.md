# Trust and safety

## Abuse and trust controls

| Risk | Control |
|---|---|
| Business impersonation | Manual verification with evidence, verified-only badge, reports, suspension, re-verification on legal identity changes |
| Cross-tenant leak | §3, automated tests, signed URLs, logged delegated access |
| Agent sends internal content publicly | §7 composer rules, separate tables, tests |
| SLA manipulation | Append-only events, no reset on reassignment, breach reasons kept |
| BPO overreach | Grants with scopes and expiry, one-click revoke, client audit |
| AI misinformation | Source-linked suggestions, human approval, kill switch |
| Spam and abuse by customers | Rate limits per user and per company, block, report, company-side "restrict customer" |
| Directory cold start mistakes | Never list companies that did not join (D-005); unclaimed profiles stay private (D-069) |
| Someone claims a business they do not represent | A code to the number confirmed on the verification call or to an email at the listing's website domain (never a free-mail domain); one active claim per company; a second claim or a "not the real business" report freezes the profile for review; high-risk categories (banks, SACCOs, mobile money, telcos, utilities, government) only through verification; unverified companies reply only to customers who wrote to them, with a money and PIN warning in the chat; MFA for owner-only actions; customer data hidden until the claim (D-071, D-100) |
| Fake or defamatory unclaimed listings | Listed only after a verification call or reviewer approval; name and category from the confirmed listing; no case counts, case content or contacts shown; not indexed; report, unlist and remove in S14 (D-078) |
| Calls or texts used to harass a number | Call caps and hours, opt-out on every call and SMS, wrong-number marking, businesses only, per-customer limits, call outcomes reviewable in S14 (D-077) |
| Case links used to spam or harass a number | Notice caps per contact, global opt-out (STOP, link, "This isn't my business"), per-customer limits on new unclaimed companies, profiles only for businesses (D-070) |
| Prompt injection or invented details in Veryheard AI | §12 customer-facing AI rules; writes only through `submit_intake` after the customer confirms |
| Cost overrun | Usage metering, plan limits, provider limits, spend alerts |

## Customer safety actions

- **Block a company**: no new messages either way; history kept; reversible (`block_business`).
- **Report a company or a message**: categories (fraud, impersonation, harassment, spam, unsafe, other),
  details, optional evidence (L2 attachments); returns a reference number; goes to console S04.
- **"This isn't the real business"**: on a claimed but unverified company; freezes the profile for review
  (D-100).
- Chats with an unverified company show "Veryheard hasn't checked this business yet. Never send money or
  PINs." (D-100).

## Rate limits (D-131, DEFAULT values; changed in S13 → Registration / Trust)

| Scope | Limit | Key |
|---|---|---|
| Email sign-in code requests | 5 per hour per email, 20 per hour per IP; Turnstile after the 2nd | email hash, IP |
| Anonymous sessions | 3 per day per device; Turnstile always | device id, IP |
| Customer messages | 30 per minute per conversation, 200 per hour | user |
| New conversations with companies | 20 per day | user |
| Veryheard AI | 50 messages and 5 submitted intakes per day; anonymous 10 messages, 2 lookups, 1 draft | user / device |
| New unclaimed companies | 3 per day per customer | user |
| Reports | 10 per day | user |
| Uploads | 50 per hour per customer; 500 per hour per organisation | user, org |
| Staff messages | 120 per minute per member | membership |
| Exports | 5 per day per organisation | org |
| Own AI provider keys: add, replace or check (D-179) | 10 per hour per organisation | org |
| Public pages (`/v1/public/*`) | 60 per minute per IP; our web servers' signed calls count per visitor, or under their own limit (D-210) | IP |
| Claim codes | 5 tries per code, 3 codes per hour per claim | claim |
| Company sign-ups (`org_sign_up`, D-170) | 3 per day per email, per device and per IP prefix; Turnstile always | email hash, device id, IP prefix, user |
| Invitations sent (`invitations`) | 50 per day per organisation; 5 sends per invitation | org, invitation |
| Invitation preview and accept (`public_ip`, `invitation_accept`) | 60 per minute per IP; 10 accepts per hour per user | IP, user |
| Two-step codes (`two_step_codes`) | 5 wrong codes per method per 15 minutes, then a 15-minute pause | user, method |
| Email step-up codes sent (`email_step_up`) | 3 per 15 minutes per user | user |
| Backup code sets (`backup_code_sets`) | 5 per day per user | user |
| Recovery requests (`recovery`) | 3 per day per user; Turnstile always | user |
| Security changes (`security_changes`: password, factors, sessions, *This wasn't me*) | 10 per hour per user | user |
| Profile edits (`profile_writes`) | 30 per hour per user | user |
| Team changes (`team_changes`: roles, suspend, remove, two-step reset, security policy) | 60 per hour per organisation | org |

Every limit answers `429 RATE_LIMITED` with `Retry-After`; repeated hits create a trust signal in S04. Each limit
applies to its key (one email, device, IP, user or organisation, as listed), never to the platform as a whole, and is
exact: at most that many allowed requests in any period of that length; refused requests do not count (D-199).

## Moderation

- The `moderation` AI capability labels new customer and staff messages, reports and profile text
  (harassment, threats, sexual content, spam, scams). Labels **flag**; they never silently block delivery
  (a message to a company is the customer's right). High-severity labels (threats, child safety) go to S04
  at once.
- Company profiles (names, descriptions, logos) are checked on change: no "verified", "official",
  "Veryheard" or impersonating names (handle rules in `docs/features/companies-and-claims/README.md`).
- Moderation decisions are logged in `moderation_actions` with an appeal path.
