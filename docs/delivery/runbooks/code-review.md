# Code review (D-168)

Every PR is reviewed against `AGENTS.md` › *Code Review Rules* by at least one reviewer that did not write it:
the Claude Code `reviewer` subagent, Codex, or both. Gordon merges.

## Which reviewers run

| PR touches | Reviewers |
|---|---|
| Anything | `reviewer` subagent, and Codex automatic review when it is connected |
| Auth, two-step sign-in, RLS, command functions, billing, AI safety, webhooks, uploads, secrets, CI | Also `security-reviewer`, or `@codex security review` |

## The loop

1. Claude Code finishes the build and runs the checks.
2. Claude Code runs `reviewer` (and `security-reviewer` where above) once on the finished branch, with a bounded brief
   (diff range, work item, checklist), fixes every P0/P1 or records why a finding is wrong, and re-checks only the fix
   commits until none is left (D-190).
3. `gh pr create`, then post the final report: `gh pr comment <n> --body-file <report.md>`. The report starts
   "## Review: reviewer subagent" so it is easy to find, and ends with the agent line of D-189. Stop.

Every comment an agent posts on GitHub (review reports, replies to review comments, PR and issue comments) ends with
one line naming the agent, because it appears under Gordon's account (D-189):

```markdown
*Co-authored by Claude Code (`reviewer` subagent) · posted from Gordon's GitHub account*
```

Name the subagent that wrote the text, or "main session". Commits carry no agent line (D-186, D-187).
4. If Codex is connected, it reviews automatically. In the next session Claude Code reads Codex's findings
   (`gh pr view <n> --comments`, `gh api repos/{owner}/{repo}/pulls/<n>/comments`), fixes or answers each with
   evidence, pushes, and comments `@codex review` to re-run.
5. Gordon merges when `ci-ok` is green and no reviewer has an open P0 or P1 (D-137).

## Without Codex

Nothing else changes: the `reviewer` report is the required review. Gordon can ask for a second opinion any time by
asking Claude Code to run `security-reviewer`, or by connecting Codex later (`codex-review.md`).

## Keeping reviewers consistent

- One rule set for all reviewers: `AGENTS.md` › *Code Review Rules*. A finding that reveals a missing rule becomes a
  line there (docs PR), so both Codex and the subagents learn it.
- Reviewers report P0 and P1 only and cite the rule. Style opinions are not findings.
- A disagreement is answered in the PR thread with evidence (a test, a decision); Gordon decides.
