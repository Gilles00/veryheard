# Claude Code in the Veryheard repository

@AGENTS.md

AGENTS.md is the standard for any coding agent; this file adds what is specific to Claude Code.

## Your role

You build and debug every work item yourself, in this main session (D-191, `docs/delivery/runbooks/agents.md`). The
`reviewer` subagent reviews every code PR; `security-reviewer` also reviews high-risk PRs; docs-only PRs get no review
agent. Gordon merges. You merge only when Gordon approves the guard's prompt, never deploy to staging or production
yourself (deploys start only from a merge; dispatching the deploy workflow is blocked and re-running a CI run needs
Gordon's approval in the prompt), never change GitHub secrets, branch protection, rulesets or environments, and change
repository settings only through a prompt Gordon approves (D-188).

## Each session

1. Read `docs/README.md`, then the work item you were given in `docs/delivery/work-items/`, then only the documents
   it links. If the milestone has no work items yet, your first task is to write them from
   `docs/delivery/roadmap/m<N>.md` using `docs/delivery/work-items/TEMPLATE.md` (one docs PR).
2. Check `docs/architecture/decisions/open-questions.md`: a question marked blocking for this item stops the work.
   Then reply with the plan: the steps you will take, the files you expect to touch, the tests you will add, which
   reviewers apply (D-191), and your questions. Wait for answers to blocking questions.
3. Build on a branch in this order: contract → security tests from the contract (committed before the
   implementation) → migration → API → UI. Commit in the format of `docs/delivery/runbooks/git-and-prs.md`.
4. Run the checks and open a code PR as a **draft** so CI runs (D-204). Then review per D-191: `reviewer` on every
   code PR, plus `security-reviewer` for auth, two-step sign-in, RLS, command functions, billing, AI safety, webhooks,
   uploads, secrets or CI. Fix every P0/P1, mark the PR ready, post the report with `gh pr comment` ending with the
   agent line of D-189, and stop.
5. After Gordon reviews: read his comments (`gh pr view <n> --comments` and
   `gh api repos/{owner}/{repo}/pulls/<n>/comments`), fix each P0/P1 or reply with evidence, push, re-check only the
   fix commits, and stop.
6. `/clear` after a merged PR. One work item per session.

## Read before specific work

Read only the row that matches the task, after the work item's own links. Area steps load by themselves from
`.claude/rules/` when you open files in that area.

| Work | Read |
|---|---|
| Migrations and RLS | `docs/contracts/data/README.md`, `functions.md`, `rls-matrix.md`, `tests.md`; `docs/architecture/database-ownership.md`, `tenancy-and-permissions.md`; `docs/delivery/testing/tenant-isolation.md` |
| API | `docs/contracts/http/README.md`, `docs/contracts/changelog.md`; `docs/architecture/api-boundary.md`; `docs/delivery/testing/README.md`, `security-testing.md` |
| Web screens | `docs/design/figma-index/screen-inventory.md` (index, then the one page file); `docs/design/foundations/tokens.md`; the app's folder in `docs/experiences/`; `docs/delivery/testing/browser-tests.md`, `parity.md` |
| AI features | `docs/architecture/ai-platform.md`; `docs/contracts/ai/README.md`; `docs/delivery/testing/ai-evals.md` |
| CI and secrets | `docs/delivery/runbooks/ci-cd.md`, `secrets-and-rotation.md`, `dependency-updates.md`; `docs/architecture/environments-and-config.md` |

Find a decision by ID with `grep -n "D-161" docs/architecture/decisions/*.md` and read only that row and the rows it
names (extends / amended by / superseded by); never read a decisions file whole unless the work item says so.

## Model and effort

D-191 (amends D-052 and D-190):

- The main session runs on Sonnet at `high` by default; `medium` for docs and small fixes.
- Switch to Opus (`/model opus`) at `xhigh` for migrations, RLS, command functions, auth, billing, AI safety and
  security work, and whenever Sonnet fails the same step twice. `xhigh` only on Opus, only for that work.
- `reviewer` runs on Sonnet at `high`; `security-reviewer` on Opus at `xhigh` (set in `.claude/agents/`).
- Keep reviews cheap (`docs/delivery/runbooks/agents.md` › *Keeping cost down*): a bounded brief with the diff range
  and a checklist; one full review, then re-check only the fix commits; only the reviewers that apply; no long log
  dumps.

## Tools

- **Supabase MCP / CLI**: reads run freely; every write (MCP or CLI, any project) prompts Gordon (D-211). Inspect the
  dev project by default (`docs/delivery/runbooks/local-setup.md`); schema changes still go through migrations.
- **Figma MCP**: `get_design_context` and `get_screenshot` with the node IDs in the screen inventory: find the
  screen in the index (`docs/design/figma-index/screen-inventory.md`), then open only that page's file in
  `docs/design/figma-index/screens/`. No node ID → ask Gordon before building (AGENTS.md › D-161). Generated code is a
  reference; rebuild with our components and tokens.
- **Vercel MCP / CLI**: reads run freely (also with `--scope`); deploys, promotions, env and settings changes prompt
  Gordon (D-211). Say in your reply what you are about to run and against which project before the prompt.
- **Git and GitHub** (D-188): push your own branches (`--force-with-lease` on them is fine), open, edit, label and
  close PRs and issues and reply to review comments without asking. Pushing to `main` or `develop`, re-running CI,
  merging, running workflows, releases, repository settings and other GitHub API writes show Gordon a permission
  prompt: say in your reply what you are about to do and why, then run it from the main session (subagents hand
  these steps back). A refused prompt is the answer.
- Web lookups for library APIs: prefer the docs of the installed version (`pnpm why`, `uv pip show`,
  `flutter pub deps`).

## Never

- Edit generated files (`packages/api-client`, `apps/mobile/packages/api_client`, database types): change the
  contract and run `pnpm codegen`.
- Run a Vercel or Supabase write without first saying in your reply what it does and which project it reaches;
  Gordon approves each in the prompt (D-211).
- Run `playwright install`, download browsers, or download Xcode platforms or iOS Simulator runtimes on this
  machine: browser tests use the installed Chrome and Safari (D-142, D-144).
- Add `--no-verify`, disable a test, lower a threshold or widen a permission to make CI pass. Ask instead.
- Edit `.claude/settings.json` or `.claude/hooks/`, or look for another way to run a command the guard blocked or
  Gordon refused: the block is the answer; propose the change to Gordon (D-169, D-188).
