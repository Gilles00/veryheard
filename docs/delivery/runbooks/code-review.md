# Code review (D-168, D-191)

Every code PR is reviewed against `AGENTS.md` › *Code Review Rules* by a reviewer that did not write it:
`reviewer`, plus `security-reviewer` for high-risk changes. Both exist in Claude Code, Codex and OpenCode and follow
`docs/agents/prompts/`; any agent may review a PR another agent built, which also spares the builder's usage (D-212).
Gordon merges.

## Which reviewers run

| PR touches | Reviewers |
|---|---|
| Docs only | None; Gordon reviews |
| Any code | `reviewer` subagent (Sonnet, `high`) |
| RLS, command functions, auth, two-step sign-in, billing, webhooks, uploads, AI safety (D-213) | Also `security-reviewer` (Opus, `high`), which also checks that the security tests cover the contract |

A PR is **docs-only** when every changed file is Markdown under `docs/` or at the repository root; any change under `.claude/`, `.github/`, `scripts/`, `supabase/`, `apps/` or `packages/` makes it a code PR. CI workflows, scripts, tooling and the agent guardrails get `reviewer` only; a guardrail change also needs Gordon's written approval in the PR (D-213).

## The loop

1. The building agent finishes the build (security tests from the contract committed before the implementation), runs
   the checks and opens a code PR as a **draft** (`gh pr create --draft`) so CI runs first (D-204).
2. The building agent (or another agent Gordon picks) runs the reviewers above once on the finished branch, with a bounded brief (diff range, work item,
   checklist), fixes every P0/P1 or records why a finding is wrong, and re-checks only the fix commits until none is
   left (D-190, D-191).
3. `gh pr ready <n>` (or `gh pr create` for a docs-only PR), then post the final report: `gh pr comment <n> --body-file <report.md>`. The report starts
   "## Review: reviewer (<agent>)" so it is easy to find, and ends with the agent line of D-189. Stop.
4. Gordon reviews. In the next session the agent reads his comments (`gh pr view <n> --comments`,
   `gh api repos/{owner}/{repo}/pulls/<n>/comments`), fixes or answers each with evidence, pushes, re-checks the fix
   commits, and stops.
5. Gordon merges when `ci-ok` is green and no reviewer has an open P0 or P1 (D-137).

Every comment an agent posts on GitHub (review reports, replies to review comments, PR and issue comments) ends with
one line naming the agent, because it appears under Gordon's account (D-189):

```markdown
*Co-authored by Claude Code (`reviewer` subagent) · posted from Gordon's GitHub account*
```

Name the subagent that wrote the text, or "main session". Commits carry no agent line (D-186, D-187).

## Keeping reviewers consistent

- One rule set for every reviewer and for the main session that builds: `AGENTS.md` › *Code Review Rules*. A finding
  that reveals a missing rule becomes a line there (docs PR).
- Reviewers report P0 and P1 only and cite the rule. Style opinions are not findings.
- A disagreement is answered in the PR thread with evidence (a test, a decision); Gordon decides.
