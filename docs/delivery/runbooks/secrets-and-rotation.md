# Secrets and rotation (D-130)

## Inventory

| Secret | Lives in | Owner | Rotate | How |
|---|---|---|---|---|
| `veryheard_api` DB password | Vercel (sensitive) per env; dev also `apps/api/.env.local` | Gordon | 6 months, on staff change | `pnpm db:role-password veryheard_api` → run the printed SCRAM statement (D-198) → update Vercel (and `apps/api/.env.local` on dev) → redeploy API → verify health |
| `veryheard_ingest` DB password (`INGEST_DATABASE_URL`) | GitHub Environments `staging` and `production` (passed to the functions by `deploy.yml` from M0.8's PR 2); dev: Supabase function secret on `veryheard-dev` | Gordon | 6 months, on suspicion | `pnpm db:role-password veryheard_ingest` → run the printed SCRAM statement (D-198, D-231) → update the secret's pooler URL → redeploy the functions → send a signed test event |
| `SEND_EMAIL_HOOK_SECRET` (Auth's Send Email Hook) | GitHub Environments `staging` and `production` (set on the functions by `deploy.yml`); Supabase Auth's hook settings on the same project | Gordon | 12 months, on suspicion | Generate a new hook secret in Supabase → set the GitHub secret to `<new>\|<old>` (both `v1,whsec_…`) and deploy: `auth-send-email` accepts either → switch the hook in Auth to the new secret → after a test sign-in, set the GitHub secret to `<new>` only and deploy |
| Supabase secret key | Vercel (API), Supabase function secrets | Gordon | 12 months, on suspicion | Create a new secret key in Supabase → update both → revoke old |
| JWT signing key (Supabase Auth) | Supabase | Gordon | 12 months | Add standby key → rotate to active → old stays in JWKS until tokens expire → revoke |
| `DJANGO_SECRET_KEY` | Vercel | Gordon | 12 months | Set `SECRET_KEY_FALLBACKS` with the old key for one deploy cycle |
| `RATE_LIMIT_SUBJECT_PEPPER` | Vercel | Gordon | Yearly, or at once if leaked | Replace and redeploy; every IP-based count starts again (no dual key: counts are minutes to a day long) |
| `INTERNAL_JOBS_HMAC_SECRET` | Vercel + Supabase Vault | Gordon | 6 months | Dual-key: set the old value as `INTERNAL_JOBS_HMAC_SECRET_PREVIOUS` and the new one as `INTERNAL_JOBS_HMAC_SECRET` (the API accepts both), switch the `pg_net` signer, then clear the previous after 24 h |
| `CRON_SECRET` | Vercel | Vercel-managed | On suspicion | Regenerate in Vercel |
| AI provider keys | Vercel per env | Gordon | 6 months | New key → deploy → revoke old at the provider |
| Stripe secret / restricted keys, webhook secret | Vercel, Supabase function secrets | Gordon | 12 months, on staff change | Roll key in Stripe (expiry window) → update → verify webhooks |
| Google Maps server key | Vercel | Gordon | 3 months | New key with the same restrictions → deploy → delete old |
| Turnstile secret | Vercel, Supabase Auth | Gordon | 12 months | Rotate in Cloudflare (overlap supported) |
| Brevo API key and webhook token (D-183), SMS, voice, FCM, VAPID private key | Vercel / function secrets | Gordon | 12 months | Provider-specific; VAPID rotation invalidates web push subscriptions (re-subscribe flow) |
| Per-company channel tokens | Supabase Vault | Company (via connect flow) | Provider rules | Reconnect in A11 |
| Per-company AI provider keys (D-179) | Supabase Vault | Company (A59) | The company's choice; Veryheard re-checks daily | *Replace key* in A59. If Veryheard may have exposed them: switch off `org_ai_keys_enabled` (S12), tell every affected company to revoke its key at the provider, then record an incident |
| `SENTRY_AUTH_TOKEN` (source map upload, D-182) | GitHub Environment `production` | Gordon | 12 months, on suspicion | Create a Sentry organisation token (releases and source maps only) → update the GitHub secret → the next deploy uploads with it → revoke the old token in Sentry. A leaked token can upload or delete source maps, not read events |
| GitHub Environment deploy tokens (Supabase, Vercel) | GitHub | Gordon | 6 months | Regenerate, update environment secrets |
| R2 access keys | GitHub `backup` env | Gordon | 6 months | New scoped key → update → revoke |
| Mobile signing keys | GitHub `mobile-release` env + offline backup | Gordon | Never (Play upload key can be reset via Google) | Keep two offline encrypted copies |

## On a suspected leak

1. Rotate the secret immediately (table above), then investigate.
2. If it was committed: rotate first, then remove from history (and treat the repository copy as public forever).
3. Check provider logs for use of the old secret; record an incident (`incident-response.md`).
