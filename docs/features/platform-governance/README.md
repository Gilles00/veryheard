# Platform governance

How Veryheard staff run the network without reading tenant content. Screens:
`docs/experiences/platform-console/README.md`.

## Platform roles and support access

| Platform role | Can |
|---|---|
| `platform_support` | Org directory metadata, lifecycle requests, request support access |
| `trust_reviewer` | Verification decisions, safety reports, moderation |
| `platform_finance` | Plans, subscriptions, credits, refunds (four-eyes for bulk changes) |
| `security_privacy` | Approve support access, privacy requests, audit, incidents |
| `product_ops` | Feature flags, templates, platform configuration |
| `root` | Manage platform staff (granting `root` needs a second root) |

**Support access** has two doors:

- **Tenant-invited** (normal): an org admin clicks "Let Veryheard support view this case / conversation" with a
  duration. No platform approval needed.
- **Break-glass** (emergency, e.g. a safety report or security incident): request with object, reason, ticket
  reference and duration (max 4 hours) → approval by a different `security_privacy` member → access → expiry.

Both are rows in `support_access_grants`; `private.has_support_access()` is the only path by which platform
staff pass content RLS. Every read under a grant is logged, and the organisation sees the entry in its audit
log (A15 → Audit). A break-glass grant also emails the organisation's owners and admins at once and raises a
platform alert (D-167). **Solo-founder rule**: while Veryheard has one staff member, four-eyes steps are recorded as
self-approved with a reason and flagged in `platform_audit_log`; because nobody else approves, every self-approved
step also emails the organisation concerned (where there is one) and appears in a weekly self-approval report kept
with the access review. Remove the exception when a second staff member joins.

## Audit

- `org_audit_log`: every config change, role/scope change, export, grant change, support access, deletion.
- `platform_audit_log`: every platform action; append-only; each row stores the hash of the previous row
  (tamper-evident chain), verified by a nightly job that also writes the newest hash to R2 with object lock
  (`audit-anchors/<date>.json`). A chain that does not match yesterday's anchor is a Sev 1 alert (D-167).
- `case_events`: append-only history of each case (D-057). No updates or deletes allowed on any of the three.

## Access reviews and privileged roles

- Quarterly: every platform staff account, every GitHub, Vercel, Supabase, Cloudflare, Stripe and Sentry member, and
  every secret's owner (`docs/delivery/runbooks/secrets-and-rotation.md`); the result is a dated note in
  `docs/architecture/decisions/process.md` and removals happen the same day.
- Granting `root` or `security_privacy`, and any new owner or admin in an organisation, raises an alert (D-167).
- Platform staff use a passkey or authenticator app (never an email code) and Cloudflare Access; their accounts are
  separate from any customer or company account they hold.

## Runtime configuration

| Thing | Table | Changed in | Rules |
|---|---|---|---|
| Feature flags and kill switches | `app.feature_flags`, `app.feature_flag_rules` | S12 | Cohorts by org, plan, market, platform, percentage; every change audited; web, Flutter and API read the same flags through `GET /v1/me` / `GET /v1/public/app-config` |
| App config | `app.app_config` | S12 | Minimum app versions per platform, maintenance message |
| Market settings | `app.market_settings` | S13 → Markets | `docs/product/markets-and-compliance.md` §2; outreach switches (D-127) |
| AI routes and budgets | `app.ai_routes`, `app.ai_budgets` | S13 → AI governance | Two routes per capability; evals passed; D-134 terms |
| Standard milestones and templates | `app.public_milestones`, `app.workflow_template_library` | S13 | Reviewed wording; used by every company (D-104) |
| Plans | `app.plans`, `app.plan_versions` (mirrored to Stripe prices) | S06 | Versioned; four-eyes for bulk price changes |

## Kill switches (minimum set)

`veryheard_ai_enabled`, `ai_web_lookup_enabled`, `ai_calls_enabled`, one per AI capability and route,
`outreach_email_enabled` / `outreach_calls_enabled` / `outreach_sms_enabled` per market,
`channel_whatsapp_enabled`, `widget_enabled`, `anonymous_sessions_enabled`, `new_company_claims_enabled`,
`billing_checkout_enabled`.
