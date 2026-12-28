# Observability and renewals

Signals, log fields and alert thresholds are in `docs/architecture/observability.md`; first steps per alert are in
`incident-response.md`. This runbook holds the settings Gordon applies in dashboards and the dates that need renewing.

## Renewals

| What | Where | When | How |
|---|---|---|---|
| `/.well-known/security.txt` (RFC 9116) | `packages/core/src/security/security-txt.ts` (customer and workspace apps) and `apps/api/veryheard/core/security_txt.py` (API) | Before 30 days are left on `Expires`; `scripts/security-txt.test.mjs` fails from then on, so `pnpm test` and CI turn red | Set `Expires` to a date at most a year ahead in both files (the test checks they agree), in a `chore:` PR |
