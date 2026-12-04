# Security testing

## Continuous (every PR, `ci.yml` and `codeql.yml`)

- pgTAP isolation, role, scope, grant, support-access and layer tests (`tenant-isolation.md`).
- API authz matrix per endpoint; schemathesis fuzzing from the contract; token-forgery tests (D-128).
- Static analysis: CodeQL (JS/TS, Python, Actions), ruff + bandit (Python), ESLint security rules, `dart analyze`,
  semgrep rule for layer imports and raw SQL formatting.
- Supply chain: dependency review (PR), osv-scanner (all lockfiles), pip-audit, Dependabot alerts, zizmor for
  workflow security, gitleaks for secrets.
- `supabase db lint` and Supabase advisors (security and performance) on the local stack.
- Security headers test on every web app and the API.

## What blocks a merge or a release (D-167)

| Finding | Blocks |
|---|---|
| Any failing isolation, layer, authz, auth or red-team test | Merge |
| CodeQL, semgrep or bandit: high or critical | Merge (a false positive is dismissed with a reason in the PR) |
| osv-scanner or pip-audit: a known exploitable vulnerability in a dependency we call | Merge, unless a recorded security exception names the fix date (D-124) |
| gitleaks: any secret | Merge; the secret is rotated even if the commit never left the branch |
| Supabase advisors: any security warning | Release |
| ZAP nightly: high | Release until fixed; medium: a work item within 14 days |
| Penetration test: critical or high | Go-live (M14.6) and the next release; medium within 30 days, low within 90 days |
| Restore drill misses Q-049's targets | The next release after the drill, until the gap has a dated fix |

## Scheduled

- Nightly on staging: end-to-end journeys per role, ZAP baseline scan (passive) of the web apps and API, live AI
  red-team sets, Supabase advisors on staging.
- Weekly: CodeQL full scan; OpenSSF Scorecard (optional).
- Quarterly: restore drill (PITR and R2), secrets rotation drill, access review of every platform account and
  GitHub/Vercel/Supabase/Cloudflare/Stripe member.

## Before launch and yearly

- External penetration test of web, API and mobile apps (M14.5) and before the first BPO or enterprise customer.
- Mobile: MASVS-style review (storage of tokens, work-cache encryption and wipe, deep-link handling, TLS).
- Load test to the SLOs; abuse test of anonymous flows (Turnstile, limits).

## Test cases that must exist (selection)

| Case | Where |
|---|---|
| JWT with `alg=none`, wrong `kid`, expired, wrong `aud`/`iss` refused | `apps/api/tests/test_auth.py` |
| Signed-out session's still-valid token refused on sensitive endpoints | same |
| Anonymous user cannot submit an intake or call account-only endpoints | `test_ai.py`, `test_authz_matrix.py` |
| Customer cannot reach any L1/L2 data through any endpoint, topic or push | `tenant-isolation.md` |
| Internal job endpoint refuses unsigned, expired and replayed calls | `test_internal_jobs.py` |
| Webhook-ingest refuses bad signatures and ignores replays; the Brevo `/email` route refuses a missing or wrong bearer token and callers outside Brevo's ranges (D-183) | `supabase/functions/webhook-ingest/*_test.ts` |
| `safe_fetch` refuses private, link-local and metadata addresses (including via redirects and DNS rebinding) | `test_safe_fetch.py` |
| Uploads: wrong type, oversize, polyglot files, EXIF location removed | `test_uploads.py`, scan job tests |
| CSP blocks inline scripts without nonce | Playwright |
| Widget refuses unregistered origins | Playwright + API |
| Rate limits return 429 with `Retry-After` | API |
| Stripe webhook forgery and duplicate events | `test_billing_webhooks.py` |
| Two-step: `aal2` actions refused at `aal1`; an email code or backup code never satisfies a role that requires two-step except to set up a new method; a step-up row for another session or user is ignored; removing the last required method refused (D-164) | `test_mfa.py`, `supabase/tests/aal2_test.sql` |
| Backup codes: each works once, constant-time compare, hashed at rest, use emailed and logged; regenerating needs `aal2` | `test_mfa.py` |
| Password reset: same response for known and unknown emails; link single-use and expired after 1 hour; two-step asked before the new password; other sessions revoked (D-165) | `test_password_reset.py` |
| Admin two-step reset: needs `team.manage` at `aal2`, refused on oneself and on an owner by a non-owner, audited, member emailed | `test_mfa.py`, pgTAP |
| Email recovery (D-173): needs a fresh code to the verified sign-in email; forces a new method before any other action; notifies the account and, for staff, every owner and admin; *This wasn't me* signs out every session and locks recovery for 24 hours; a sole owner's request completes only after 24 hours and any sign-in cancels it | `test_recovery.py` |
| Auth actions (D-185): Auth succeeds and the completion transaction fails → `jobs.security` finishes it with one set of effects; an Auth timeout leaves the intent `pending` and the API answers 503; a retry while pending → 409 (sign-outs reuse the intent); a password intent is completed or failed from the stored-hash fingerprint; a revoked session is refused before Auth answers; no password, code or token is stored in an intent | `test_auth_intents.py`, `supabase/tests/m1_security_tables.test.sql` |
| Logs and Sentry carry no email, token, code or message text: a request with each in its body, headers and query leaves none in captured logs or events | `test_log_scrubbing.py` |
| Redaction before AI providers: card numbers, codes, passwords, ID numbers masked; emails and phones replaced (unit test on the gateway, not only evals) | `apps/api/veryheard/ai/tests/test_redaction.py` |
| Deletion pipeline removes a customer's rows, storage objects, vectors, search rows, caches and the copy at each processor, and leaves `audit.deletion_receipts` | `test_deletion_pipeline.py` |
| Data export contains every field in the privacy inventory the person can see, and nothing from L1/L2 | `test_data_export.py` |
| A restored backup re-applies deletion receipts before use | restore drill script (`backups-and-restore.md`) |
| Coding-agent guard: the hook refuses every command and path in its deny list, including through `bash -c`, `&&`, `;`, subshells and env prefixes | `node --test .claude/hooks/guard.test.mjs` (CI `docs` job) |
