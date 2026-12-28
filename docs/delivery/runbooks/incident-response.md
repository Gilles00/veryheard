# Incident response

## Severity

| Sev | Meaning | Response |
|---|---|---|
| 1 | Data exposure across tenants or to the public; account takeover at scale; production down | Immediately, all hands; status page; consider kill switches and Vercel Attack Challenge Mode |
| 2 | Major feature down (chat, sign-in, AI front door with no fallback), payment processing broken | Within 1 hour |
| 3 | Degraded (queue lag, one provider failing over, slow pages) | Same day |
| 4 | Minor bug, no user impact | Normal work item |

## First steps by alert

| Alert | First steps |
|---|---|
| Uptime: API health failing | The issue names the failing component (`db`, `queues`, `jwks`): Supabase status and `/v1/health` by hand; recent deploy? → instant rollback. Monitor settings: `observability.md` › Uptime monitors |
| API 5xx spike | Vercel logs by route; recent deploy? → instant rollback; DB health in Supabase |
| Queue age / dead letters | Console S07; consumer logs; provider status; retry after fix |
| Escalation job failed | `cron.job_run_details`; run `private.run_escalations(now())` manually through the guard on dev to reproduce |
| AI failover > 20 % | Provider status; open circuit? consider kill switch for that route; customers keep manual paths |
| AI spend > 80 % | Check for abuse (rate-limit logs), lower budgets, kill switch if needed |
| Stripe webhook failures | Stripe dashboard deliveries; `webhook-ingest` logs; replay from Stripe after the fix |
| New security advisor warning | Read it; fix in a `sec:` PR the same day if it concerns RLS or exposure |
| Suspected cross-tenant leak | Sev 1: disable the affected endpoint or feature flag, preserve logs, follow the breach steps |

## Personal-data breach

1. Contain (kill switch, revoke keys, rotate secrets) and preserve evidence (logs, audit tables) — do not delete.
2. Assess: what data, whose, how many, which markets, ongoing or not.
3. Notify: regulators where required within 72 hours of awareness (GDPR/UK GDPR; other markets per lawyer), affected
   companies (as controllers) without undue delay, affected people when the risk is high.
4. Record in the breach register (console S10) with decisions and timings.
5. Post-incident review within 5 business days; actions become work items.

## Afterwards

Every Sev 1–2 gets a written review (what happened, impact, timeline, root cause, what changes), stored in
`docs/delivery/incidents/<date>-<slug>.md` (no personal data).
