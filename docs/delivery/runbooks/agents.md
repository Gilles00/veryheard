# Claude Code agents and guardrails (D-169, D-191)

> **Any agent (D-212).** Codex and OpenCode work under the same rules, state and guard as Claude Code; this runbook
> describes the Claude Code side. Switching agents, models per agent and setup: `docs/agents/README.md`. Area rules
> live in `docs/agents/rules/`, not `.claude/rules/`.

The main Claude Code session builds every Veryheard work item itself (D-191). Two project subagents in
`.claude/agents/` review it; each starts with a fresh context, its own instructions and read-only tools, and inherits
the project's permission rules and the guard hook. The main session keeps the work item, the plan and every question
to Gordon. Gordon merges every PR.

## The team

| Who | Does | Can edit | Model | Effort |
|---|---|---|---|---|
| Main session | Plans, writes the security tests from the contract, builds contract → migration → API → UI, runs the checks, opens the PR | Yes | Sonnet; Opus for high-risk work (below) | `high`; on Opus `high`, or `xhigh` for RLS and auth (below); `medium` for docs and small fixes |
| `reviewer` | Reviews every code PR against `AGENTS.md` › Code Review Rules; P0/P1 only | No | Sonnet | `high` |
| `security-reviewer` | Also reviews PRs that touch RLS, command functions, auth, two-step sign-in, billing, webhooks, uploads or AI safety; checks the security tests cover the contract | No | Opus | `high` |

Docs-only PRs get no review agent; any change under `.claude/`, `.github/`, `scripts/`, `supabase/`, `apps/` or
`packages/` is a code PR (`code-review.md`). Codex is not used (D-191; `codex-review.md` applies only if it comes back). The
Flutter app has its own developer; the main session notes parity changes the mobile app needs instead of editing
`apps/mobile`.

**High-risk work** (D-213) means migrations, command functions, auth, billing, webhooks, uploads and AI safety. For it
the main session switches to Opus (`/model opus`) at `high`, and at `xhigh` only for migrations that create or change
RLS and for authentication, two-step, sessions, recovery and anything that grants access. It also switches to Opus
whenever Sonnet fails the same step twice, and back to Sonnet when the risky part is done. The work item's `Effort`
line names the setting.

Area instructions (what to read first, the steps for that area) live in `docs/agents/rules/` (`database.md`,
`api.md`, `web.md`, `security.md`), read before changing files in that area by every agent (D-212). They point at
`AGENTS.md`; they do not repeat it.

## How a work item runs

1. Read `docs/README.md`, the work item and only the documents it links; look decisions up by ID
   (`grep -n "D-161" docs/architecture/decisions/*.md`). Reply with the plan (steps, files, tests, questions) and wait
   for answers to blocking questions.
2. Build on a branch in order **contract → security tests from the contract → migration → API → UI**. The security
   tests (isolation, layers, authz, two-step) are written from the contract and the rules before the implementation
   and committed first, so they test what the contract promises rather than what the code does. Every migration, RLS
   change and command function is its own PR (D-052).
3. Run the full checks (`pnpm lint`, `typecheck`, `test`, `api:test`, `contracts:check`); pgTAP runs in CI (D-195).
4. Review per D-191: `reviewer` on every code PR, plus `security-reviewer` where it applies; none for docs-only PRs.
   A code PR is opened as a draft first so CI runs (D-204). Fix every P0/P1, re-check only the fix commits, mark the
   PR ready and post the final report as a comment (`code-review.md`). Stop.
5. After Gordon's review: read his comments, fix each P0/P1 or reply with evidence, push, re-check the fix commits,
   stop. `/clear` after the PR merges.

## Keeping cost down (D-190, D-191)

Quality comes from the right reviewer looking at the right diff, and the strongest model on the risky steps, not from
long open-ended runs.

1. **Bounded briefs.** Give a reviewer the work item path, the diff range, the decisions that apply and a checklist
   taken from `AGENTS.md` › Code Review Rules; ask for P0/P1 only. Ask for adversarial probing (trying bypasses,
   building throwaway repositories) only for auth, RLS, command functions, billing or webhook changes, and say so in
   the brief.
2. **One full review, then focused re-checks.** Run the reviewers that apply once on the finished branch. After fixing
   their findings, re-check only the fix commits (`git show <fix>`), not the whole branch again.
3. **Only the reviewers that apply.** `reviewer` for every code PR; `security-reviewer` only for the high-risk areas
   above; no review agent for docs-only PRs.
4. **Model and effort match the task.** Main session on Sonnet at `high`; Opus at `high` for high-risk work and at
   `xhigh` only for RLS and auth (D-213), or after Sonnet fails the same step twice; `medium` for docs and small fixes. Each subagent's model and effort are set
   in its file in `.claude/agents/`.
5. **Read only what the task needs.** The area rules named in `AGENTS.md` › Where the truth lives, decisions by ID, the screen inventory's
   index and then only the page file you need (`docs/design/figma-index/screen-inventory.md`).
6. **Quiet tool output.** No long log dumps or repeated watch output; read the failing step, not the whole log.
   `/clear` after each merged PR. One work item per session.

## Parallel work

- Inside one work item, only read-only work runs in parallel (reviews, looking things up).
- Separate work items can run at the same time, each in its own git worktree and Claude Code session
  (`git worktree add ../veryheard-m1-5 -b feat/m1-invitations develop`). Pick items that do not touch the same
  migration sequence, contract file or screen. Migrations from parallel branches are renumbered at rebase, never
  edited after merge.

## Does this change code quality?

- **Keeps**: a reviewer that did not write the code on every code PR; a second, deeper security reviewer on the risky
  ones; security tests written from the contract before the implementation; every guardrail below.
- **Gives up**: a separate test writer that never saw the implementation. The tests-first order and the
  `security-reviewer`'s check of the tests against the contract stand in for it.
- **Rules that keep quality up**: every session follows `AGENTS.md`; nothing merges without `ci-ok` and a review with
  no open P0/P1; Opus takes over a step Sonnet has failed twice.

## Guardrails that are enforced, not only written

| Layer | What it stops |
|---|---|
| `.claude/settings.json` allow / ask / deny rules | Allow: routine git and GitHub work. Ask: the steps in the *Ask Gordon* row below. Settings also turn off Claude Code's commit and PR attribution (D-187). Ask: Vercel and Supabase writes too (D-211). Deny: GitHub secrets and tokens, deleting the repository, browser and Xcode downloads, reading `.env*`, editing generated clients and the guardrails |
| `.claude/hooks/guard.mjs` (`PreToolUse`, also in subagents; the hook command ends in `\|\| exit 2`, so a guard that crashes blocks instead of letting everything through) | The same commands when wrapped (`bash -c`, `eval`, `&&`, `$(…)`, heredocs), split and tokenised like a shell (quotes, comments, heredocs, wrappers and package runners such as `pnpm exec` and `uv run`, global options such as `git -c` and `gh pr -R`, combined flags such as `gh api -iXDELETE`) and also scanned as a whole line, the strictest result winning; a line whose values the shell computes (`$…`, `{a,b}`, `xargs`) gets a prompt; parses every `git push` so only `main` and `develop` are gated; `--no-verify`, piping downloads into a shell, destructive deletes, any write to `.claude/settings.json` or `.claude/hooks/`, a commit identity other than Gordon's (`-c user.*`, `GIT_AUTHOR_*`/`GIT_COMMITTER_*`, `--author`, `git config user.*`; D-186) or an agent `Co-Authored-By` trailer (D-187), the Vercel CLI called by path or through `node`, and every Supabase or Vercel MCP tool that is not a read (SQL must be a `select`) |
| No credentials on the Mac | Staging and production secrets live only in GitHub Environments and Vercel (D-055, D-130) |
| Branch protection and environment approvals | Anything that slips past the above still cannot reach `main` or production without Gordon. **Not on yet**: branch protection on the private repository needs GitHub Pro (Q-056) and environments arrive in M0.10, so until then the guard and Gordon's approval of every merge are the only barriers |

### Three tiers for git and GitHub (D-188)

| Tier | What | How it behaves |
|---|---|---|
| **Free** | Push own branches (also `--force-with-lease`), open/edit/label/close/reopen PRs and issues, reply to review comments, read this repository's PRs, issues and comments through `gh api` (other reads prompt), local branch work (`checkout --orphan`, `switch -C`, `branch -D`, rebase) | Runs with no prompt. The guard approves by itself one plain line such as `git push -u origin feat/m1-x` or `gh api repos/{owner}/{repo}/pulls/12/comments` (`ALLOW_LINES` in `guard.mjs`); push in a separate command, not at the end of an `&&` chain. Any other push or `gh api` form gets a prompt |
| **Ask Gordon** | Vercel and Supabase writes, CLI or MCP, production included (D-211); push or `--force-with-lease` to `main` or `develop`; `gh pr merge`; `gh pr close --delete-branch`; `gh run rerun` (a `ci` run on `develop` or `main` includes the deploy jobs); `gh workflow run/enable/disable` for workflows other than `deploy.yml` (and any dispatch by numeric workflow ID); `git diff` with a path outside the repository; a checkout, restore, switch, stash or reset in another directory; pushing a tag or any non-branch ref; `git diff --no-index`; `--output` to a file inside the repository; releases; `gh repo edit/create/fork`; Actions variables; deleting a remote branch, an issue or a PR; force-push without a lease on a feature branch; `--tags`/`--all`; other `gh api` writes | The guard returns `ask` and Claude Code shows Gordon a prompt with the reason. Only the main session runs these; in a subagent the guard turns the ask into a block so it hands the step back |
| **Never** | Force-push `main`/`develop` without a lease, delete them (also through `gh api` refs or `--prune`), `--mirror`; `--no-verify`; history rewriting; GitHub secrets, `gh auth token`, branch protection, rulesets, environments, webhooks, collaborators; repository delete, rename, archive or visibility; dispatching `deploy.yml`; `.env*`, also through a glob; writing into `.git/` or a git or shell configuration file (redirects such as `>`, `>\|`, `&>>`, or `tee`, `cp`, `mv`, `dd`); editing the guardrails, also through `--output`, a checkout or restore from another commit, or a stash or forced checkout while Gordon has uncommitted guardrail edits | Blocked; no prompt can approve it. Gordon does it himself |

Tests for the hook: `node --test .claude/hooks/guard.test.mjs` (CI `docs` job). The guard is a seatbelt against
mistakes, not a sandbox: a script started through an allowed tool (`pnpm`, `uv run`, `node --test`) can do what the
guard never sees, so branch protection (Q-056) stays the real backstop. The whole-line scans also read message text,
so a commit message or PR body that mentions a blocked command (`gh secret`, `vercel build`, `gh pr merge`) is refused
or prompts: write the text to a file and pass `git commit -F <file>` or `gh pr create --body-file <file>`. A blocked call shows the reason to
the agent, which must ask Gordon instead of finding another way; a refused prompt counts the same. Only Gordon edits the settings and the hook; agents
propose the change in their reply.
