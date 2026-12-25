# Rollback and recovery

How to undo a bad change, from the fastest lever to the slowest. Decisions: D-055 (only CI deploys), D-167 (targets
and this runbook). Deploy order: `deployments.md`. Backups: `backups-and-restore.md`. Who decides: Gordon; Claude
Code prepares and never runs a staging or production rollback itself.

## Targets (Q-049, DEFAULT)

| Target | Value | Measured by |
|---|---|---|
| Data loss after a database disaster (RPO) | ≤ 5 minutes | PITR on production |
| Service back after a disaster (RTO) | ≤ 4 hours | Quarterly restore drill |
| One organisation's data restored | ≤ 1 business day | Restore drill, one organisation |
| A bad deploy undone | ≤ 15 minutes from the decision | Vercel instant rollback, flags |

## Order of levers (use the first that works)

1. **Kill switch or feature flag** (console S12, seconds): turn off the feature, capability, AI route or channel
   (`docs/features/platform-governance/README.md` › Kill switches). Every risky change ships behind a flag (D-135),
   so this is usually enough.
2. **AI agent or AI route**: copy the previous agent version into a new draft and publish it (A48 → Performance →
   versions; the publish rules and audit of D-157 still apply; if the screen has no *Restore this version* action yet,
   design it in Figma first, D-161); or disable the route so the gateway
   fails over to the other approved provider (S13). Embeddings: keep the previous `embedding_models` row `active`
   until the new one's recall passes (`ai-evals.md`); rolling back means switching `active` back, never deleting the
   old vectors before the new ones pass.
3. **Web apps and API** (Vercel instant rollback, minutes): promote the previous production deployment of the
   affected project (`veryheard-api`, customer, workspace, console). Safe because every migration is backward
   compatible with the previous API release (expand → migrate → contract).
4. **Edge functions**: Gordon runs the `deploy` workflow manually for the environment with `ref` set to the previous
   release tag (M0.10); every checkout uses that tag, so it redeploys the functions (and, in production, the API and
   web apps) from it. A run with a `ref` skips the migrations with a notice: the older tree lacks the newer migrations,
   which `supabase db push` refuses, and the database is only fixed forward (levers 5–6).
5. **Database change that is wrong but harmless to keep**: fix forward with a new migration in its own PR (D-052);
   there are no down-migrations.
6. **Security fix in the database** (an RLS policy or command function that leaks): a `sec:` migration that restores
   the previous policy or revokes `execute` goes through the hotfix path (`git-and-prs.md` › Hotfix) with production
   approval the same hour; until it lands, turn off the affected endpoint or feature by flag (Sev 1,
   `incident-response.md`).
7. **Mobile apps**: store releases cannot be pulled back. Use flags and kill switches first; if a build is harmful,
   halt the staged rollout (Play) or phased release (App Store), ship a fixed build, and raise
   `app_config.min_app_version_<platform>` only once the fixed build is live in both stores (`mobile-releases.md`).
8. **Data damaged by a bug** (rows wrong, not lost): restore the affected tables from PITR into a **new** project, then
   copy back only the affected rows of the affected organisations through a reviewed script, writing
   `org_audit_log` entries "restored from backup <time>". Never restore PITR over production for one organisation's
   problem: it rewinds every organisation.
9. **Disaster** (production database lost or unusable): PITR restore to a new project, or the latest R2 dump if PITR
   is unavailable; re-apply `audit.deletion_receipts` before the data is used; point Vercel env vars at the new
   project through the `production` environment; smoke test; post the status page note.

## After any rollback

- Write what happened in the incident note (`incident-response.md`); Sev 1–2 get a review.
- Add a test that would have caught it, in the PR that fixes it.
- If a flag saved the day, keep it until the fix has run in production for a week.
