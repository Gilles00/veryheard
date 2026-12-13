# M<N>.<n> — <title>

Status: TODO
Kind: db | cmd | api | web | mobile | ai | infra | docs
Effort: xhigh (Opus: migrations that create or change RLS; authentication, two-step, sessions, recovery, granting access) | high (Opus) (other migrations, command functions, billing, webhooks, uploads, AI safety) | high (Sonnet: normal build) | medium (Sonnet: docs, small fixes); D-213, other agents in `docs/agents/README.md`
Branch: `<type>/m<N>-<short-name>`
Depends on: M<N>.<n>, …

## Why

One or two sentences: what this delivers and for whom.

## Read (only these)

- `docs/contracts/...` (sections)
- `docs/features/...` (sections)
- `docs/architecture/...` (sections)
- `docs/experiences/...` and Figma nodes (UI only)
- **Figma (D-161, UI only)**: node IDs from the page's file in `docs/design/figma-index/screens/` (find it in the index
  `screen-inventory.md`), or *Not in Figma* with
  Gordon's answer: *design in Figma first* or *build in code from the design system, then add to Figma*

## Contract changes (first, in this PR)

- `docs/contracts/http/paths/<file>.yaml`: …
- `docs/contracts/data/<file>.md`: …
- `docs/contracts/changelog.md`: one line (client-visible changes only)

## Steps

1. …
2. …

## Files expected to change

- `supabase/migrations/<timestamp>_m<N>_<what>.sql`
- `apps/api/veryheard/domains/<domain>/...`
- …

## Tests

- pgTAP: `supabase/tests/<file>.test.sql` — cross-tenant, roles, scopes, layers, …
- API: `apps/api/tests/...` — anonymous, other tenant, wrong role, MFA required, schema conformance, idempotency
- Web / Flutter: unit, widget, Playwright / integration tests named here

## Done when

- [ ] …
- [ ] `ci-ok` green; review report (reviewer subagent, D-191) has no open P0/P1
- [ ] Docs and decisions updated if behaviour changed

## Open questions

- Q-xxx (blocking? yes/no)

## Progress

Kept by whichever agent is working (Claude Code, Codex or OpenCode) and committed with every step, so any agent can
continue after a session ends (AGENTS.md › Sessions, D-212). Steps are at most ~150 changed lines each.

Agent: <who did the last step> · PR: <#n, draft, or none yet>

- [ ] 1. <step>
- [ ] 2. <step>

**Next**: <the exact next action, in one line>

### Questions

- <question> → <Gordon's answer and date, or *waiting*>

### Handoff

<Only when a session stopped mid-step: what is half-done, what failed, what to try next. At most 15 lines.>
