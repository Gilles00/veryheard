# Supabase

## Projects (region `eu-west-1`, Ireland, D-194)

All three are new Veryheard projects, created as `docs/delivery/runbooks/local-setup.md` §4 describes. Plans and
organisations: D-145.

| Project | Plan | Used by |
|---|---|---|
| `veryheard-dev` | Free (Free Plan organisation) | Local development through the guard script; API previews until M0.10 (D-202) |
| `veryheard-staging` | Free (same Free Plan organisation) | Staging; Vercel previews read it from M0.10 |
| `veryheard-prod` | Pro + PITR add-on (Pro organisation) | Production |

## One-time settings per project (Gordon)

1. **API**: exposed schemas — none (D-111); GraphQL off.
2. **Auth**: providers Apple, Google, Email (OTP 6 digits, no magic link in apps), Anonymous sign-ins on;
   **CAPTCHA = Cloudflare Turnstile** with the secret key; phone provider off (D-094); MFA TOTP on; asymmetric **JWT
   signing keys** (ES256) migrated and the legacy secret revoked (D-128); access-token expiry 900 s; refresh-token
   rotation on; Send Email Hook → `auth-send-email`; Site URL and redirect URLs per app and environment; custom SMTP
   only if the email hook is not used.
3. **Database roles**: after the M0.2 migration, set the `veryheard_api` password without the password ever
   reaching Supabase (D-198). In your own terminal, run `pnpm db:role-password veryheard_api`. It prints a new
   random password once, plus an `alter role veryheard_api with password 'SCRAM-SHA-256$…'` statement holding only
   the SCRAM verifier. Then:
   - Save the password in your password manager and in Vercel (sensitive) for that environment. For dev only, it
     also goes into the git-ignored `apps/api/.env.local` as part of `DATABASE_URL` (local-setup §4). It goes nowhere
     else.
   - Paste the statement into that project's SQL editor and run it.
   - Clear the terminal (Cmd+K; in tmux also `tmux clear-history`) before quitting it, so no saved scrollback keeps
     the password.

   Never type a plain password into an `alter role` statement: logs and the editor's history would keep it. Use the
   **Supavisor transaction pooler** URL with user `veryheard_api.<ref>`.

   After the M0.8 migration, do the same for `veryheard_ingest`, `webhook-ingest`'s login (D-231):
   `pnpm db:role-password veryheard_ingest`, run the statement, keep the password in your password manager, and
   store the transaction pooler URL with user `veryheard_ingest.<ref>` as the secret `INGEST_DATABASE_URL`: in the
   `staging` and `production` GitHub Environments (`deploy.yml` passes it to the functions from M0.8's PR 2), and on dev as a function
   secret on `veryheard-dev`. It goes nowhere else; the role can only call `private.ingest_provider_event`.
4. **Storage**: buckets come from migrations; check that no bucket is public except `public-assets`.
5. **Network**: SSL enforcement on; consider network restrictions when static egress exists. The API checks the
   server's certificate (`sslmode=verify-full`, D-206) against `apps/api/veryheard/certs/supabase-ca.crt`; if
   Supabase announces a new root CA, download it from Project Settings → Database → SSL Configuration and replace the
   file in a PR before the old one expires (a test fails once it has). `webhook-ingest` pins the same CA from
   `supabase/functions/_shared/supabase-ca.ts`; replace both in the same PR (a Deno test fails if they differ).
6. **Backups**: PITR on production; nightly R2 backups via `backup.yml`.
7. **Secrets for edge functions**: set by `deploy.yml` from GitHub Environment secrets.

## Working rules

- Schema changes only through migrations (`docs/architecture/database-ownership.md`); the dashboard is read-only for
  agents and for Gordon except the one-time settings above.
- Before each release: Advisors (security, performance) show no new warnings.
- Extension versions are not pinned in migrations (Supabase ignores version clauses since 2026-08).
- Free projects (dev, staging) pause after a week without activity; restore a paused project from the dashboard.
