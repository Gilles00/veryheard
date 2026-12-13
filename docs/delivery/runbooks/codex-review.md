# Codex code review (D-123, optional since D-168)

**Codex cloud reviews on GitHub are not in use since D-191.** Codex as a local agent is in use (D-212) and follows
`docs/agents/README.md`; its `reviewer` and `security-reviewer` are in `.codex/agents/`. Codex reviews nothing in the current flow (`code-review.md`); this runbook applies only if
Gordon brings Codex back.

Codex is one of the reviewers in `code-review.md`. When it is connected it reviews every pull request automatically;
when it is not, the Claude Code `reviewer` subagent's report is the required review. Claude Code builds and fixes;
Gordon merges.

## Set up (Gordon, once — M0.10)

1. Set up Codex cloud and connect the GitHub repository (Codex settings → code review).
2. Turn on **Automatic reviews** for the repository so every new PR gets a review without a comment.
3. Confirm Codex can read `AGENTS.md`: its *Code Review Rules* section defines what counts as P1 here; Codex reports
   P0 and P1 findings in GitHub.
4. Open a test PR and check that a review appears (👀 reaction, then a review).

## Using it

- Re-run a review after fixes: comment `@codex review` on the PR.
- Security-sensitive PRs (auth, RLS, billing, AI safety, webhooks, uploads): also comment `@codex security review`.
- Ask for a focus: `@codex review for tenant isolation and layer leakage`.
- Scoped rules: add a nested `AGENTS.md` with its own `## Code Review Rules` next to the code it governs (for
  example `apps/api/AGENTS.md`); keep rules short and testable, and cite the doc they come from.

## Handling findings

- Claude Code fixes P0/P1 findings or replies with evidence (test, doc rule) when a finding is wrong; Gordon decides
  disagreements.
- UI pull requests: Codex checks for a Figma node ID or Gordon's recorded answer (D-161, `AGENTS.md` › Design system).
- A finding that reveals a missing rule becomes a line in `AGENTS.md` → Code Review Rules (docs PR).
- Never merge with an open P0/P1 from any reviewer (D-137, D-168).
