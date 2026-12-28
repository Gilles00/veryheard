# Privacy and data rights

Product and engineering rules, not legal advice (Q-016). Markets: `docs/product/markets-and-compliance.md`.

## Minimum data (D-095)

For a customer Veryheard keeps only: the verified email from sign-in, the name they choose, an optional photo
(never imported), language, notification settings and device tokens, consent records, the age confirmation
(yes/no, Q-029), and their own content (messages, cases, attachments, AI chats). It does **not** collect a phone
number, date of birth, gender, address, ID numbers or contacts, and never stores location (the device location
is sent only with a search, D-095, D-119). Companies see the customer's name only; the email only if the
customer shares it with that company (D-008).

## Personal-data inventory (update in the same PR as any new field)

| Data | Subject | Where | Purpose | Retention (DEFAULT, confirm with Q-016) | Processors |
|---|---|---|---|---|---|
| Email, name, photo, language | Customer, staff | `auth.users`, `app.profiles`, `avatars` bucket | Account | Account life + 30 days after deletion request | Supabase, Brevo (email, EU) |
| Device tokens | Customer, staff | `app.push_devices` | Push | Until sign-out or invalid | Firebase (FCM), Apple (APNs), browser push services |
| Consent and sharing records | Customer | `app.contact_shares`, `app.consents` | Prove consent (D-008) | Account life + 2 years | Supabase |
| Messages, cases, attachments | Customer ↔ company | `app.messages`, `app.cases`, `attachments` bucket | Service (company is controller, Veryheard processor) | Company's retention; 90 days after termination | Supabase, Vercel, AI providers (redacted), Brevo and push services for notifications |
| Veryheard AI chats and drafts | Customer | `app.messages` (Veryheard org), `app.ai_intake_drafts` | Intake (Veryheard is controller) | Account life; unsent anonymous drafts 7 days | AI providers (redacted) |
| Photos read by AI | Customer | Not stored unless added to a draft | Intake | Discarded after reading | Vision AI providers |
| Voice input | Customer | Not stored (D-086) | Dictation | Not kept | Speech-to-text providers |
| Business contact points | Business | `app.company_contact_points` | Reach businesses | While the profile exists | Search providers, Google Places (live only) |
| Call records and transcripts | Business | `app.outreach_calls` | Verification (market-gated) | Transcript 30 days, outcome kept | Voice providers |
| Verification evidence | Company | `verification-evidence` bucket | Trust | 12 months after decision | Supabase |
| Billing contacts and tax ids | Company | Stripe, `app.subscriptions` | Billing | Legal accounting periods | Stripe |
| Logs and audit | Everyone | Vercel/Supabase logs, `audit.*` | Security | Logs 30 days; auth logs 90 days; audit 2 years | Vercel, Supabase, Sentry (US, D-182) |
| Error reports, traces, warning and error logs, replays on error (D-182, D-236) | Everyone using a web app | Sentry projects in `loomatic-systems` (US) | Find and fix faults | Sentry's plan retention | Sentry (US) |

Replay (D-236): every web-app session, anonymous visitors included, is recorded into a buffer **in the browser's memory**; it leaves the device only when an error is captured, with all text, inputs and media masked, no network detail, and links that can carry personal data left out. Error reports, traces and logs are scrubbed of emails, tokens, long numbers, query strings, cookies, bodies and user details before they are sent (D-207).
| Sign-in security: passkeys and authenticator factors (public keys and TOTP secrets), backup-code hashes, step-ups, login activity (device label, country, shortened IP), recovery requests (D-164, D-165) | Customer, staff, platform staff | `auth.mfa_factors` and Supabase passkey tables; `private.mfa_backup_codes`, `private.session_step_ups`, `private.mfa_email_challenges`, `private.security_events`, `private.account_recovery_requests`, `private.security_notice_tokens`, `private.auth_admin_intents`, `private.session_revocations` | Account security | Factors and codes: until removed or account deletion; step-ups: session end; email challenges and notice tokens: 7 days; Auth intents and session revocations: 90 days; login activity: 1 year; recovery requests: 2 years | Supabase, Brevo (email, EU) |
| Invitations: invited email, role, inviter (M1.5) | Staff (invitee) | `app.org_invitations` | Join an organisation | 90 days after accepted, revoked or expired | Supabase, Brevo (email, EU) |
| Company sign-up answers: business phone, website, address, the owner's role title (D-174, M1.10) | Company (business data; the owner's role title is staff data) | `private.org_signup_answers`, `app.branches`, `app.org_memberships.title` | Account, verification, matching | While the organisation exists | Supabase |
| Request pipeline: the caller's user id and the stored response of a create (it can hold message text or names) for idempotency; rate-limit keys naming a user, organisation, invitation or claim id, or an HMAC of an email, IP, IP prefix or device id (never the raw value), with the times of the requests counted in the current window (D-199, M0.3) | Customer, staff | `private.idempotency_keys`, `private.rate_limit_buckets` | Safe retries, abuse prevention | Idempotency keys 24 hours; rate-limit rows until the newest counted request leaves its window (swept hourly); not exported, since they expire within a day | Supabase |
| Provider events: the verified body of each webhook from Stripe, Meta, Brevo and later voice and SMS providers (it can hold billing contacts, business phone numbers and WhatsApp message text, the email address of a bounced or complaining recipient), with the provider's event id (D-231, M0.8) | Company, staff, customer (as recipients or senders on company channels), business | `private.provider_inbox` | Process provider events once (`jobs.inbox`) | Payload nulled 7 days after processing, row deleted 30 days after processing (the sweep comes with `jobs.inbox`); nothing arrives from a real provider before M6.3 and M12; not exported, since the parsed facts live in their own tables | Supabase |

## Rights in the app

- **Access and download** (C73): a ZIP of the customer's profile, consents, conversations, cases and
  attachments they can see, AI chats; built by `jobs.exports` within 24 hours; link valid 7 days.
- **Correct** (C71): name, photo, language, email (re-verified).
- **Delete** (C77; required by app stores): 30-day grace, then deletion of the account and the customer's own
  content where the law requires; messages already sent to a company stay with that company (the company is
  controller) but are pseudonymised to "Deleted user"; derived rows (vectors, summaries, previews) removed;
  processors notified where they hold data. A receipt without content stays in the audit log.
- **Object / restrict**: through support (`privacy@veryheard.com`), tracked in `app.privacy_requests` with
  due dates (S10).
- Requests about a company's records are routed to that company (A15 Privacy tab) with a deadline.
- **Legal holds** pause deletion for the held records only.

## Consent and cookies

- The web apps use only strictly necessary cookies and local storage (session, preferences) at launch; no
  analytics or advertising cookies (Q-038). If that changes, a consent banner (C92) ships first.
- First contact with a company shows what it will see (D-008); the choice is stored.

## Processors and transfers

Every processor has a DPA, appears in the public sub-processor list and is reviewed yearly. AI providers
follow D-134 (no training, short or zero retention, EU processing where offered). A provider a company connects
with its own key (D-179) is that company's processor under the company's own agreement, not a Veryheard
sub-processor: the company names it in its privacy notice, and Veryheard's DPA with companies says calls to it are
made on the company's instruction; the same D-134 masking applies to what is sent. International transfers
rely on the mechanisms the lawyer confirms (Q-016).

## Engineering rules

- New personal-data field → this inventory, the export builder and the deletion pipeline in the same PR.
- No personal data in logs, error reports, analytics events, AI run logs or URLs (except opaque ids).
- Pseudonymise in analytics rollups; no raw identifiers leave the database for reporting.
- Breach procedure: `docs/delivery/runbooks/incident-response.md` §Personal-data breach (regulator notice
  within 72 hours where required).
