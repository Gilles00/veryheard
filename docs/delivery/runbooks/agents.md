# Claude Code subagents and guardrails (D-169)

Claude Code builds Veryheard through a main session and a small team of project subagents in `.claude/agents/`.
Each subagent starts with a fresh context, its own instructions and a limited set of tools; it inherits the project's
permission rules and the guard hook. The main session keeps the work item, the plan and every question to Gordon.

## The team

| Subagent | Does | Can edit | Effort |
|---|---|---|---|
| `planner` | Reads the work item and linked docs; returns steps, files, tests, questions, risks | No | high |
| `db-builder` | One migration, RLS change or command function, with pgTAP tests and the data contract | Yes | xhigh |
| `api-builder` | Django endpoints and jobs from the OpenAPI contract, authz tests, codegen | Yes | high |
| `web-builder` | Web screens from Figma node IDs with the design system; stops when a screen is not in Figma | Yes | high |
| `test-writer` | Isolation, layer, authz and two-step tests from the contract, without reading the implementation | Yes (tests) | xhigh |
| `reviewer` | Review against `AGENTS.md` › Code Review Rules; P0/P1 only | No | high |
| `security-reviewer` | Deep review for auth, RLS, billing, AI safety, webhooks, uploads, secrets, CI | No | xhigh |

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
| `.claude/hooks/guard.mjs` (`PreToolUse`, also in subagents) | The same commands when wrapped (`bash -c`, `&&`, `$(…)`); parses every `git push` so only `main` and `develop` are gated; `--no-verify`, piping downloads into a shell, destructive deletes, any write to `.claude/settings.json` or `.claude/hooks/`, a commit identity other than Gordon's (`-c user.*`, `GIT_AUTHOR_*`/`GIT_COMMITTER_*`, `--author`, `git config user.*`; D-186) or an agent `Co-Authored-By` trailer (D-187), the Vercel CLI called by path or through `node`, and every Supabase or Vercel MCP tool that is not a read (SQL must be a `select`) |
| No credentials on the Mac | Staging and production secrets live only in GitHub Environments and Vercel (D-055, D-130) |
| Branch protection and environment approvals | Anything that slips past the above still cannot reach `main` or production without Gordon |

### Three tiers for git and GitHub (D-188)

| Tier | What | How it behaves |
|---|---|---|
| **Free** | Push own branches (also `--force-with-lease`), open/edit/label/close/reopen PRs and issues, reply to review comments, re-run CI, read anything through `gh api`, local branch work (`checkout --orphan`, `switch -C`, `branch -D`, rebase) | Runs with no prompt |
| **Ask Gordon** | Push or `--force-with-lease` to `main` or `develop`; `gh pr merge`; `gh workflow run/enable/disable`; releases; `gh repo edit/create/fork`; Actions variables; deleting a remote branch, an issue or a PR; force-push without a lease on a feature branch; `--tags`/`--all`; other `gh api` writes | The guard returns `ask` and Claude Code shows Gordon a prompt with the reason. Only the main session runs these; in a subagent the guard turns the ask into a block so it hands the step back |
| **Never** | Force-push `main`/`develop` without a lease, delete them, `--mirror`; `--no-verify`; history rewriting; GitHub secrets, `gh auth token`, branch protection, rulesets, environments, webhooks, collaborators; repository delete, rename, archive or visibility; deploys; `.env*`; editing the guardrails | Blocked; no prompt can approve it. Gordon does it himself |

Tests for the hook: `node --test .claude/hooks/guard.test.mjs` (CI `docs` job). A blocked call shows the reason to
the agent, which must ask Gordon instead of finding another way; a refused prompt counts the same. Only Gordon edits the settings and the hook; agents
propose the change in their reply.
