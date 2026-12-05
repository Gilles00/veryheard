# Claude Code subagents and guardrails (D-169)

Claude Code builds Veryheard through a main session and a small team of project subagents in `.claude/agents/`.
Each subagent starts with a fresh context, its own instructions and a limited set of tools; it inherits the project's
permission rules and the guard hook. The main session keeps the work item, the plan and every question to Gordon.

## The team

| Subagent | Does | Can edit | Effort | Model (D-190) |
|---|---|---|---|---|
| `planner` | Reads the work item and linked docs; returns steps, files, tests, questions, risks | No | high | Sonnet |
| `db-builder` | One migration, RLS change or command function, with pgTAP tests and the data contract | Yes | xhigh | Opus |
| `api-builder` | Django endpoints and jobs from the OpenAPI contract, authz tests, codegen | Yes | high | session's |
| `web-builder` | Web screens from Figma node IDs with the design system; stops when a screen is not in Figma | Yes | high | session's |
| `test-writer` | Isolation, layer, authz and two-step tests from the contract, without reading the implementation | Yes (tests) | xhigh | Opus |
| `reviewer` | Review against `AGENTS.md` › Code Review Rules; P0/P1 only | No | high | session's; Sonnet for docs-only or routine PRs |
| `security-reviewer` | Deep review for auth, RLS, billing, AI safety, webhooks, uploads, secrets, CI | No | xhigh | Opus |

The Flutter app has its own developer; `web-builder` notes parity changes instead of editing `apps/mobile`.

## How a work item runs

1. Main session: read the work item; ask `planner` for the plan; post the plan and questions to Gordon; wait for
   answers to blocking questions (CLAUDE.md step 2).
2. Build in order **contract → migration → API → UI**, one subagent at a time per area: `db-builder` (own PR),
   `test-writer` for that PR's isolation tests, then `api-builder`, then `web-builder`.
3. Main session runs the full checks (`pnpm lint`, `typecheck`, `test`, `db:test`, `api:test`, `contracts:check`).
4. `reviewer` on the branch; `security-reviewer` too when `planner` flagged a risk. The main session fixes every P0/P1
   (through the builder subagent), re-runs the reviewer, then opens the PR and posts the final report as a comment
   (`code-review.md`). Stop.

## Keeping subagent cost down (D-190)

Quality comes from the right reviewer looking at the right diff, not from long open-ended runs.

1. **Bounded briefs.** Give a subagent the work item path, the diff range or files, the decisions that apply and a
   checklist taken from `AGENTS.md` › Code Review Rules; ask reviewers for P0/P1 only. Ask for adversarial probing
   (trying bypasses, building throwaway repositories) only for auth, RLS, command functions, billing or webhook
   changes, and say so in the brief.
2. **One full review, then focused re-checks.** Run `reviewer` (and `security-reviewer` where it applies) once on the
   finished branch. After fixing its findings, re-check only the fix commits (`git show <fix>`), not the whole branch
   again.
3. **Only the reviewers that apply.** `security-reviewer` only for auth, RLS, command functions, billing, AI safety,
   webhooks, uploads, secrets or CI; never for docs-only PRs. No `planner` for small fixes (CLAUDE.md step 6).
4. **Model and effort match the task.** The table above sets each subagent's model and effort in its file in
   `.claude/agents/`. The main session passes `model: sonnet` to `reviewer` for docs-only or routine PRs, and keeps the
   session's model for anything with code.
5. **Quiet tool output.** No long log dumps or repeated watch output in the main session; read the failing step, not
   the whole log. `/clear` after each merged PR.

## Parallel work

- Inside one work item, only read-only work runs in parallel (planning, reviews, looking things up).
- Separate work items can run at the same time, each in its own git worktree and Claude Code session
  (`git worktree add ../veryheard-m1-5 -b feat/m1-invitations develop`). Pick items that do not touch the same
  migration sequence, contract file or screen. Migrations from parallel branches are renumbered at rebase, never
  edited after merge.

## Does this change code quality?

- **Helps**: smaller, focused contexts; a reviewer and a test writer who did not write the code; the plan is checked
  before code exists.
- **Costs**: more tokens and a little more time per item; a subagent does not see the conversation, so the main
  session must pass the work item path, the decisions that apply and Gordon's answers in its prompt.
- **Rules that keep quality up**: one writer per area at a time; every subagent reads `AGENTS.md`; nothing merges
  without `ci-ok` and a review with no open P0/P1; if a subagent's result looks wrong, the main session re-runs or
  fixes it rather than passing it on.
- Small fixes (a typo, one test) do not need subagents; the main session does them directly.

## Guardrails that are enforced, not only written

| Layer | What it stops |
|---|---|
| `.claude/settings.json` allow / ask / deny rules | Allow: routine git and GitHub work. Ask: the steps in the *Ask Gordon* row below. Settings also turn off Claude Code's commit and PR attribution (D-187). Deny: deploys, GitHub secrets and tokens, deleting the repository, browser and Xcode downloads, reading `.env*`, editing generated clients and the guardrails |
| `.claude/hooks/guard.mjs` (`PreToolUse`, also in subagents; the hook command ends in `\|\| exit 2`, so a guard that crashes blocks instead of letting everything through) | The same commands when wrapped (`bash -c`, `eval`, `&&`, `$(…)`, heredocs), split and tokenised like a shell (quotes, comments, heredocs, wrappers and package runners such as `pnpm exec` and `uv run`, global options such as `git -c` and `gh pr -R`, combined flags such as `gh api -iXDELETE`) and also scanned as a whole line, the strictest result winning; a line whose values the shell computes (`$…`, `{a,b}`, `xargs`) gets a prompt; parses every `git push` so only `main` and `develop` are gated; `--no-verify`, piping downloads into a shell, destructive deletes, any write to `.claude/settings.json` or `.claude/hooks/`, a commit identity other than Gordon's (`-c user.*`, `GIT_AUTHOR_*`/`GIT_COMMITTER_*`, `--author`, `git config user.*`; D-186) or an agent `Co-Authored-By` trailer (D-187), the Vercel CLI called by path or through `node`, and every Supabase or Vercel MCP tool that is not a read (SQL must be a `select`) |
| No credentials on the Mac | Staging and production secrets live only in GitHub Environments and Vercel (D-055, D-130) |
| Branch protection and environment approvals | Anything that slips past the above still cannot reach `main` or production without Gordon. **Not on yet**: branch protection on the private repository needs GitHub Pro (Q-056) and environments arrive in M0.10, so until then the guard and Gordon's approval of every merge are the only barriers |

### Three tiers for git and GitHub (D-188)

| Tier | What | How it behaves |
|---|---|---|
| **Free** | Push own branches (also `--force-with-lease`), open/edit/label/close/reopen PRs and issues, reply to review comments, read this repository's PRs, issues and comments through `gh api` (other reads prompt), local branch work (`checkout --orphan`, `switch -C`, `branch -D`, rebase) | Runs with no prompt. The guard approves by itself one plain line such as `git push -u origin feat/m1-x` or `gh api repos/{owner}/{repo}/pulls/12/comments` (`ALLOW_LINES` in `guard.mjs`); push in a separate command, not at the end of an `&&` chain. Any other push or `gh api` form gets a prompt |
| **Ask Gordon** | Push or `--force-with-lease` to `main` or `develop`; `gh pr merge`; `gh pr close --delete-branch`; `gh run rerun` (a `ci` run on `develop` or `main` includes the deploy jobs); `gh workflow run/enable/disable` for workflows other than `deploy.yml` (and any dispatch by numeric workflow ID); `git diff` with a path outside the repository; a checkout, restore, switch, stash or reset in another directory; pushing a tag or any non-branch ref; `git diff --no-index`; `--output` to a file inside the repository; releases; `gh repo edit/create/fork`; Actions variables; deleting a remote branch, an issue or a PR; force-push without a lease on a feature branch; `--tags`/`--all`; other `gh api` writes | The guard returns `ask` and Claude Code shows Gordon a prompt with the reason. Only the main session runs these; in a subagent the guard turns the ask into a block so it hands the step back |
| **Never** | Force-push `main`/`develop` without a lease, delete them (also through `gh api` refs or `--prune`), `--mirror`; `--no-verify`; history rewriting; GitHub secrets, `gh auth token`, branch protection, rulesets, environments, webhooks, collaborators; repository delete, rename, archive or visibility; deploys the agent would run itself (the Vercel CLI, `supabase db push`, `supabase functions deploy`) and dispatching `deploy.yml` (deploys start only from a merge); `.env*`, also through a glob; writing into `.git/` or a git or shell configuration file (redirects such as `>`, `>\|`, `&>>`, or `tee`, `cp`, `mv`, `dd`); editing the guardrails, also through `--output`, a checkout or restore from another commit, or a stash or forced checkout while Gordon has uncommitted guardrail edits | Blocked; no prompt can approve it. Gordon does it himself |

Tests for the hook: `node --test .claude/hooks/guard.test.mjs` (CI `docs` job). The guard is a seatbelt against
mistakes, not a sandbox: a script started through an allowed tool (`pnpm`, `uv run`, `node --test`) can do what the
guard never sees, so branch protection (Q-056) stays the real backstop. The whole-line scans also read message text,
so a commit message or PR body that mentions a blocked command (`gh secret`, `vercel build`, `gh pr merge`) is refused
or prompts: write the text to a file and pass `git commit -F <file>` or `gh pr create --body-file <file>`. A blocked call shows the reason to
the agent, which must ask Gordon instead of finding another way; a refused prompt counts the same. Only Gordon edits the settings and the hook; agents
propose the change in their reply.
