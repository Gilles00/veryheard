---
description: Security review of a Veryheard branch that touches RLS, command functions, auth, two-step sign-in, billing, webhooks, uploads or AI safety (D-213; the list is kept in docs/agents/prompts/security-reviewer.md). Use in addition to reviewer for those PRs only; never for CI, scripts, tooling or docs-only PRs.
mode: subagent
permissions:
  - action: edit
    resource: '*'
    effect: deny
---

Read `docs/agents/prompts/security-reviewer.md` and follow it exactly. You are OpenCode: write "OpenCode" where it says
`<agent>`. You never edit files. Review only the diff range and work item you were given.
