# Security architecture

Security and privacy are the first requirement (user, 2026-11-25). This page is the threat model and the
controls each layer must implement. It is product and engineering guidance, not legal advice (Q-016).

## 1. Principles

1. **Deny by default.** RLS on every table; no policy, no access. Endpoints without explicit permission
   classes fail CI.
2. **Least privilege everywhere**: narrow permissions and scopes for people; `NOINHERIT` login role with no
   privileges for Django; `service_worker` only executes system functions; CI tokens per environment.
3. **Tenant context from the row**, never from the client.
4. **Layers never leak** (D-014, D-122): public, internal, restricted, derived and system data live apart.
5. **Collect less** (D-095): the safest data is data we never stored.
6. **Privileged actions need MFA (`aal2`), a reason and an audit entry.**
7. **Platform operators govern; they do not read tenant content by default** (D-029).
8. **Assume breach**: short-lived tokens, rotation runbooks, tamper-evident audit, tested restores.

## 2. Assets and data classification

| Class | Examples | Rules |
|---|---|---|
| Secret | Provider keys, Vault channel tokens, companies' own AI provider keys (Vault, D-179), HMAC secrets, DB passwords, signing keys | Never in code, logs, client builds or AI prompts; never returned by an API once stored; rotation runbook |
| Restricted | Restricted notes, sensitive attachments (IDs, finance, health), verification evidence, claim codes (hashed), call transcripts | L2 layer, named access lists, short retention, strong audit |
| Confidential | Messages, cases, internal notes, contacts, AI transcripts, billing records | Tenant isolation, encryption in transit and at rest, retention policies |
| Internal | Metrics, configuration, workflow templates | Role-based access |
| Public | Public company profiles, help content | Still served through the API with rate limits |

Customer data held is the minimum in D-095. Veryheard is **not end-to-end encrypted**: companies read the
chats sent to them and AI processes content under the rules in `docs/features/veryheard-ai/safety-rules.md`;
the privacy notice says so plainly.

## 3. Threat model (top risks and controls)

| Threat | Controls |
|---|---|
| Cross-tenant read or write (IDOR, policy bug) | Composite FKs, RLS on every table, commands derive `org_id`, Django runs as `authenticated`, pgTAP + API isolation tests per table/endpoint, P0 rule for every reviewer (D-168) |
| Internal note or restricted content reaching a customer (UI, API, push, AI, search, cache) | Separate tables and topics per layer, derived data inherits layers, customer modules cannot import staff modules (lint rule), leakage tests for views, endpoints, topics, push and AI contexts |
| Account takeover | No passwords for customers; OTP rate limits; Turnstile; short access tokens (15 min) with refresh rotation; two-step sign-in (passkey or authenticator app) required for owner/admin/finance and all platform staff, optional for everyone else, backup codes hashed (D-164); leaked-password check, reset links that need the two-step check first and end other sessions (D-165); session list and "sign out other devices"; login activity and new-device emails; session check on sensitive endpoints (D-128) |
| Recovery abuse (social engineering support, SIM or email takeover used to reset) | No phone recovery anywhere; email codes never satisfy required two-step; admin resets need `team.manage` at `aal2`, cannot target oneself or an owner, and email the member; email recovery is instant but tells the account and every owner and admin at once, with *This wasn't me* that signs out every session and locks recovery; a sole owner waits 24 hours; Veryheard staff never restore access by hand (D-165, D-173) |
| Business impersonation and fraudulent claims | Claim codes to confirmed contacts or listing-domain email only, one active claim, freeze on dispute, high-risk categories through verification, unverified warning in chats (D-100, D-101) |
| Prompt injection and AI data leakage | Customer text, files and web pages are data; read-only tools; commands need a user tap; redaction before provider calls; layer-filtered retrieval; red-team evals per route (D-134, D-135) |
| Abuse (spam, harassment, scraping, bot sign-ups, cost attacks on AI) | Turnstile, three-layer rate limits (D-131), per-user AI budgets, blocks and reports, outreach caps and opt-outs |
| Webhook forgery and replay | Signature checks on raw bodies, unique provider event ids, timestamps and nonces for internal calls |
| SSRF (link previews, web lookup, logo fetch) | One `safe_fetch` helper: https only, ports 443/80, DNS resolved once and checked against private/link-local/metadata ranges, no redirects to private ranges, 2 MB / 5 s limits, content-type allow-list |
| XSS, clickjacking, CSRF | No raw HTML from users (Markdown subset rendered by an allow-list renderer), strict CSP with nonces, `frame-ancestors`, bearer tokens (not cookies) for the API, SameSite cookies on web apps |
| Malicious uploads | Type allow-list, size limits, magic-byte checks, malware scan (Q-012), image re-encode removing metadata (location), downloads only through 5-minute signed URLs with `Content-Disposition: attachment` for non-images |
| Supply-chain compromise | D-124: cooldowns, lockfiles, SHA-pinned actions, no install scripts, osv-scanner, CodeQL, SBOM, least-privilege `GITHUB_TOKEN`, environment approvals |
| AI coding agent misuse (an agent deploys, pushes to a protected branch, reads `.env`, edits generated files, weakens a test or a permission) | Deny and ask rules in `.claude/settings.json` and the `PreToolUse` guard hook, which also runs in subagents and makes every sensitive GitHub step wait for Gordon's approval in a prompt (D-188); no staging or production credentials on the developer's machine; Supabase MCP read-only on dev; branch protection and environment approvals; review by a reviewer that did not write the code (D-168, D-169) |
| Secret leakage | gitleaks in CI and pre-commit, Vercel sensitive env vars, no secrets in `NEXT_PUBLIC_*` or Flutter builds, rotation runbook |
| Insider misuse (platform staff) | Support access only by grant (tenant-invited or break-glass with second approver), every read logged and visible to the organisation, hash-chained platform audit |
| Data loss | PITR on production, nightly encrypted logical backups and storage copies to Cloudflare R2 with object lock, quarterly restore drill |
| Denial of service and cost spikes | Vercel Firewall and bot protection, Supabase limits, per-route throttles, AI budgets and circuit breakers, Google Maps quotas, Stripe-side limits |

## 4. Controls by layer

**Edge (Cloudflare + Vercel)**: DNSSEC, CAA records, HSTS preload, Vercel Firewall custom rules (block
`/internal/*` from the public, rate-limit auth-adjacent routes), bot protection on web apps, Cloudflare
Access for the console (D-120), Turnstile widgets on anonymous flows.

**API (Django)**: D-128 token verification; D-129 headers; DRF defaults `DEFAULT_PERMISSION_CLASSES =
[IsAuthenticated]` and `DEFAULT_THROTTLE_CLASSES` set; every view declares permissions explicitly; request
body limit 1 MB (uploads go to Storage directly); JSON only; no browsable API in production; `DEBUG = False`
outside dev; `ALLOWED_HOSTS` exact; `SECURE_PROXY_SSL_HEADER` per Vercel; errors as problem+json without
internals; structured logs with PII scrubbing.

**Database (Supabase)**: RLS forced on every table; no exposed schemas; `security definer` functions with
`search_path = ''`; append-only audit tables; Vault for channel credentials; SSL enforced; database password
rotated on staff changes; network restrictions considered once static egress exists; Supabase security
advisors clean before each release.

**Realtime**: private channels only (`config: { private: true }`); RLS on `realtime.messages` per topic
pattern; payloads carry ids and small non-sensitive fields; clients refetch.

**Storage**: private buckets; object paths `{org_id}/{object}/…`; no read or write policies for client
roles (all transfers through signed URLs); 5-minute signed URLs; exports expire after 7 days.

**Web apps (Next.js)**: Supabase session via `@supabase/ssr` in `HttpOnly` cookies that no page script reads
(D-221); server code calls the API with the verified user's token, and browser calls go through a same-origin route
that does the same; workspace and console routes open only once `getMe` confirms the access and any two-step check
the person must do (D-221, D-223), except the `/v1` routes, where the API decides (D-224); no secrets in client bundles (`server-only` imports); CSP nonces through middleware/proxy;
dependency on third-party scripts limited to Stripe.js, Turnstile, Google Maps JS on the pages that need them.

**Mobile (Flutter)**: tokens in `flutter_secure_storage` (Keychain / Keystore); work-mode cache encrypted and
wiped on switch, sign-out or membership loss (D-102); no secrets in the binary (only publishable keys and
restricted Maps keys); release builds obfuscated (`--obfuscate --split-debug-info`); TLS only; screenshots
of work screens allowed (staff need them) but internal notes never shown in notifications or app switcher
previews on iOS (privacy overlay **DEFAULT**); App Attest / Play Integrity tokens sent with abuse-prone
requests from M14 **DEFAULT**.

**CI/CD (GitHub)**: branch protection (D-137); `permissions: {}` at workflow top with per-job grants; no
`pull_request_target` with checkout of PR code; Environment secrets with approval for production; OIDC
where providers support it; Actions pinned by SHA; Dependabot; CodeQL; secret scanning (gitleaks).

**AI**: `docs/architecture/ai-platform.md` §6 and `docs/features/veryheard-ai/safety-rules.md`.

## 5. Identity and session rules (summary)

Customers: Apple, Google, email code (D-094), passkey (D-164). Staff in the app: same methods; staff on the web
workspace: email + password, magic link, Google, Apple or passkey; two-step sign-in (passkey or authenticator app;
backup codes to recover; email codes only where the organisation allows them and never for required roles) for owner,
admin, finance and every platform staff member (D-164); passwords and recovery per D-165; privileged endpoints and
commands check `private.aal2()`. Access tokens 15 minutes **DEFAULT**, refresh
tokens rotate; staff sessions end after inactivity (12 hours **DEFAULT**, organisation setting); sign-out
is per device; suspension and removal take effect on the next request.

## 6. Audit and logging

- `audit.org_audit_log`: every configuration change, role/scope change, export, grant change, support
  access, deletion, setup-assist application ("with Veryheard AI").
- `audit.platform_audit_log`: every platform action; append-only; each row stores the previous row's hash;
  nightly verification, and the newest hash is copied to R2 with object lock so the chain can be checked against a
  copy no database role can change (D-167).
- `private.security_events`: sign-ins, new devices, two-step changes, password resets and recovery requests per
  person, shown to them as *Login activity* (D-164).
- `app.case_events`: append-only case history.
- Application logs: structured JSON, request id, user id (UUID), org id, route, status, latency — never
  message bodies, emails, phones, tokens, codes or AI prompts with customer content. Crash reports (logs and Sentry)
  keep the exception's type, message and stack, redacted; database errors keep their first line only (D-207). Every
  error-level line is a Sentry event, scrubbed the same way (D-208), at most one per error a minute (D-209).

## 7. Privacy engineering

`docs/features/privacy-and-data-rights/README.md` holds the rules (minimum data, rights, retention,
processors). Engineering duties: every new personal-data field is added to that file's inventory in the
same PR; deletion pipelines cover database rows, storage, vectors, search rows, caches and processors;
exports include everything the person can see about themselves; AI providers receive redacted content only.

## 8. Compliance map (to confirm with lawyers, Q-016)

GDPR / UK GDPR (EU hosting, rights in app, DPAs, records of processing, DPIA for AI and outreach, EU/UK
representative if needed), US state privacy laws (CCPA/CPRA and others), COPPA (age gate, Q-029), EU AI Act
transparency for chatbots (Veryheard AI is always labelled, D-096), European Accessibility Act (WCAG 2.2 AA,
D-044), PCI DSS scope kept minimal (Stripe Checkout, SAQ A), telemarketing and messaging laws for outreach
(D-127), app-store privacy disclosures and in-app account deletion.

## 9. Where each part of security is written

| Concern | Documents |
|---|---|
| Testing (proving controls and data handling) | `docs/delivery/testing/security-testing.md`, `tenant-isolation.md`, `ai-evals.md` |
| Governance (who may do what, audit, support access) | `docs/features/platform-governance/README.md`, `docs/contracts/data/governance.md`, `docs/features/identity-and-membership/README.md` |
| Observability (security signals and alerts) | `docs/architecture/observability.md` §3a |
| Rollback and recovery | `docs/delivery/runbooks/rollback.md`, `backups-and-restore.md`, `incident-response.md` |
| Guardrails for the product's AI | `docs/features/veryheard-ai/safety-rules.md`, `docs/architecture/ai-platform.md` §6 |
| Guardrails for coding agents | `CLAUDE.md`, `AGENTS.md`, `.claude/settings.json`, `.claude/hooks/guard.mjs`, `docs/delivery/runbooks/agents.md` |
| Sign-in, two-step and recovery | D-164–D-166, `docs/experiences/company-workspace/sign-in-and-security.md` |
