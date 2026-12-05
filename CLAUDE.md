# Claude Code in the Veryheard repository

@AGENTS.md

The rules above are shared with Codex. This file adds only what is specific to Claude Code.

## Your role

You build and debug, through the subagents in `.claude/agents/` when the work item has several parts (D-169,
`docs/delivery/runbooks/agents.md`). Every PR is reviewed by the `reviewer` subagent, by Codex if Gordon has it
connected, or by both (D-168); Gordon merges. You merge only when Gordon approves the guard's prompt, never deploy
to staging or production yourself (deploys start only from a merge; dispatching the deploy workflow is blocked and
re-running a CI run needs Gordon's approval in the prompt), never change GitHub secrets, branch protection, rulesets or environments, and change repository
settings only through a prompt Gordon approves (D-188).

## Each session

1. Read `docs/README.md`, then the work item you were given in `docs/delivery/work-items/` and only the
   documents it links. If the milestone has no work items yet, your first task is to write them from
   `docs/delivery/roadmap/m<N>.md` using `docs/delivery/work-items/TEMPLATE.md` (one docs PR).
2. Ask `planner` for the plan, then reply with: the steps you will take, the files you expect to touch, the tests
   you will add, and your questions. Wait for answers to blocking questions.
3. Build on a branch in the order contract → migration → API → UI (`db-builder`, `test-writer`, `api-builder`,
   `web-builder`; one writer per area at a time). Pass each subagent the work item path, the decisions that apply
   and Gordon's answers: it does not see this conversation. Commit in the format of
   `docs/delivery/runbooks/git-and-prs.md`.
4. Run `reviewer` (and `security-reviewer` for auth, RLS, billing, AI safety, webhooks, uploads or CI); fix every
   P0/P1; open the PR; post the report with `gh pr comment`, ending with the agent line of D-189; stop.
5. After any later review (Codex or Gordon): `gh pr view <n> --comments` and
   `gh api repos/{owner}/{repo}/pulls/<n>/comments`; fix each P0/P1 or reply with evidence; push; re-run the
   reviewer; stop.
6. `/clear` after a merged PR. One work item per session. Small fixes need no subagents.

## Effort

`xhigh` for migrations, RLS, command functions, auth, billing, AI safety and security work; `high` for
API endpoints and UI. Keep subagents cheap without losing quality (D-190, `docs/delivery/runbooks/agents.md` ›
*Keeping subagent cost down*): bounded briefs with the diff range and a checklist; one full review, then re-check only
the fix commits; `security-reviewer` only where it applies, never on docs-only PRs; pass `model: sonnet` to `reviewer`
for docs-only or routine PRs. Each subagent's model and effort are set in `.claude/agents/`.

## Tools

- **Supabase MCP**: read-only, dev project only (`docs/delivery/runbooks/local-setup.md`). Use it to inspect,
  never to change. Schema changes go through migrations.
- **Figma MCP**: `get_design_context` and `get_screenshot` with the node IDs in
  `docs/design/figma-index/screen-inventory.md`. No node ID → ask Gordon before building (AGENTS.md › D-161). Generated code is a reference; rebuild with our components
  and tokens.
- **Vercel MCP / CLI**: read logs and deployments; never deploy to staging or production.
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
- Run `supabase db push`, `supabase functions deploy`, `vercel deploy --prod` or anything against a project
  other than dev.
- Run `playwright install`, download browsers, or download Xcode platforms or iOS Simulator runtimes on this
  machine: browser tests use the installed Chrome and Safari (D-142, D-144).
- Add `--no-verify`, disable a test, lower a threshold or widen a permission to make CI pass. Ask instead.
- Edit `.claude/settings.json` or `.claude/hooks/`, or look for another way to run a command the guard blocked or
  Gordon refused: the block is the answer; propose the change to Gordon (D-169, D-188).
