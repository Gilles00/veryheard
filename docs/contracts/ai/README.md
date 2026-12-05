# AI pilot implementation contracts

These files are versioned handoff inputs for M7, M8 and M11. They configure no live service.

- [Candidate routes](routes-pilot.yaml): provider order by capability; no route is enabled here.
- [Tool and output schemas](schemas.yaml): first gateway and company-agent schema contracts.
- [Release thresholds](thresholds.yaml) and [synthetic fixtures](fixtures/pilot.jsonl): starting acceptance data, not a finished eval suite.
- [Prompt v1: company agent](prompts/company-agent-v1.md): initial release candidate.

At M7.1, build the gateway and resolve the candidate records into a deployment-owned
`apps/api/veryheard/ai/routes.yaml`. Each enabled route needs an exact stable model ID or snapshot,
adapter version, a region, latency and spend limits, approved D-134 data terms, and an eval result
for that exact configuration. Record these under Q-037 before enabling the route. No model ID or
data processing agreement is implied by a shortlist. Keep credentials out of all these files.

Candidate routing is separate from company-provided keys (D-179/D-180). An initially shipped
capability needs two qualified providers unless a documented exception applies. Never retry a
policy denial through a different provider. If a safe answer cannot be produced, return a draft
or hand off as specified by the capability. Customer data and tenant authorization can never be
overridden by a model, tool argument, source document or route configuration.

For M7.6, run deterministic fixtures in CI before running paid live evals. Expand the starter set
with synthetic or approved de-identified cases grouped by risk, source type, channel, language
and accent. Keep expected results, scorer versions, sample counts and approval records; report
results separately for each model, prompt and capability. Missing mandatory coverage fails the gate.

Read [delivery evals](../../delivery/testing/ai-evals.md) and [AI architecture](../../architecture/ai-platform.md).
