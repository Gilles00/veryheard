# Security-sensitive work (auth, two-step, billing, webhooks, uploads)

Applies when you change: `apps/api/veryheard/core/**`, `apps/api/veryheard/domains/identity/**`, `apps/api/veryheard/domains/billing/**`, `apps/api/veryheard/integrations/stripe/**`, `apps/api/veryheard/integrations/storage/**`, `apps/api/veryheard/jobs/**`, `supabase/functions/**`, `docs/contracts/data/identity.md`, `docs/contracts/data/billing.md`, `docs/contracts/storage/**`, `**/auth/**`, `**/billing/**`, `**/webhooks/**`, `**/uploads/**`.

High-risk work: use the high-risk model and effort for your agent before you start (`docs/agents/README.md` ›
Models and effort, D-191).

## Read first

- `docs/architecture/security-architecture.md`
- `docs/delivery/testing/security-testing.md` and `tenant-isolation.md`
- The decisions the work item names, looked up by ID (auth and two-step: D-128, D-164, D-165, D-173)
- `docs/delivery/runbooks/stripe.md` for billing; `secrets-and-rotation.md` when a secret is involved

## Steps

1. Write the security tests from the contract before the implementation and commit them first: the authz matrix,
   two-step cases for anything marked `aal2`, webhook signature and replay cases, upload type, size and magic-byte
   cases.
2. Webhooks verify the raw-body signature and reject replays (Brevo's `/email` route uses the bearer token and IP
   checks of D-183). Uploads check type, size and magic bytes and strip EXIF. Signed URLs live 5 minutes at most.
3. Never log tokens, codes, emails, phone numbers or bodies.
4. Run `reviewer` and `security-reviewer` (`docs/agents/prompts/`); ask the security reviewer for adversarial probing
   in the brief.

## Rules that apply (AGENTS.md; not repeated here)

- § 2 rules 1, 5, 7, 9, 11
- *Code Review Rules* › Severity (P0 list); Security and privacy; Tenant isolation and RLS; Layers and AI
