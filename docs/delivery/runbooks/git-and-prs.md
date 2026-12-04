# Git, pull requests and reviews

Branching and PR rules (D-051, D-052), the review loop (D-123, D-168) and merge gates (D-137).

## Branches

- `main`: production. Protected. Only receives release PRs from `develop`.
- `develop`: staging. Protected. Receives feature PRs.
- Feature branches from `develop`: `<type>/m<N>-<short-name>` (`db/m3-messages-table`, `feat/m3-customer-chats`,
  `fix/m4-reopen-window`, `docs/decisions-q032`).
- Never commit directly to `main` or `develop`. Never force-push shared branches.

## Commit identity (D-186)

Every commit, by Gordon or by any agent, is authored and committed as `Gordon <gmatsiko@byanyuma.com>`. Set it once in
each clone (worktrees share it) and check it at the start of a session:

```bash
git config user.name "Gordon"
git config user.email "gmatsiko@byanyuma.com"
git config user.name; git config user.email   # check
```

Never commit with another identity or override it (`-c user.*`, `GIT_AUTHOR_*`, `GIT_COMMITTER_*`), and never add a
`Co-Authored-By:` line for Claude, Codex or any other agent (D-187). Reviewers treat any other author or committer in a PR as P1 (AGENTS.md).

## Commit messages (Conventional Commits)

```
<type>(<scope>): <summary in imperative, lower case, no full stop, ≤ 72 chars>

<body: what and why, wrapped at 72 chars; optional for small changes>

Refs: M<N>.<n>[, D-xxx | Q-xxx]
```

- **type**: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `ci`, `style`, `perf`, `db` (migration-only),
  `sec` (security hardening).
- **scope**: `auth`, `tenancy`, `profile`, `maps`, `messaging`, `cases`, `workflows`, `sla`, `notifications`,
  `routing`, `channels`, `widget`, `billing`, `console`, `privacy`, `ai`, `claims`, `bpo`, `api`, `customer`,
  `workspace`, `mobile`, `ui`, `core`, `db`, `contracts`, `infra`, `ci`, `docs`.
- One logical change per commit.

## Pull requests

- **Every migration, RLS change and command function is its own PR**; small related UI items may share one (D-052).
- Title in commit format with the item id: `feat(customer): add chats list (M3.7)`. Target `develop`.
- Fill in every section of `.github/pull_request_template.md`.
- Before opening: lint, typecheck, unit tests, `pnpm db:test`, `pnpm api:test`, `pnpm contracts:check` pass locally.
- UI changes: screenshots at 393 px (and 1440 px for web layouts) next to the Figma node ID.
- List any new dependency (why, licence, version age), environment variable, migration, edge function, queue or
  cron job.
- Keep PRs under ~400 changed lines where possible.

## Review loop (D-123, D-168; details in `code-review.md`)

1. Claude Code runs the `reviewer` subagent (and `security-reviewer` for security-sensitive PRs), fixes P0/P1,
   opens the PR (`gh pr create`), posts the final report as a comment, and stops.
2. If Codex is connected, it **reviews automatically** (P0/P1 findings only, per `AGENTS.md` → Code Review Rules); for
   security-sensitive PRs, comment `@codex security review`.
3. Claude Code (next session or when asked) reads any new findings, fixes or answers each with evidence, pushes, and
   re-runs the reviewer (or comments `@codex review`).
4. Gordon reviews, resolves conversations and squash-merges into `develop` once `ci-ok` is green and no reviewer has
   an open P0/P1.

## Releases

- Release PR `develop` → `main` titled `release: <yyyy-mm-dd>`, listing items. Merge commit (not squash). The
  production workflow waits for approval, deploys, and tags `v<major>.<minor>.<patch>`.
- Hotfix: `hotfix/<name>` from `main`, PR to `main`, then merge `main` back into `develop`.
- **Mobile**: store versions follow their own numbering. Before a backend release the app depends on, confirm the
  app version that uses it is published or still compatible (D-060). Raise `app_config` minimum versions only after
  the new version is live in both stores.

## What Claude Code never does

Merge; push to `main`/`develop`; rewrite history on a branch under review; change repository settings; deploy
staging or production.
