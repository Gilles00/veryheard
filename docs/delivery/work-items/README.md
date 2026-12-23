# Work items

A work item is one buildable task with exact reading links, so an agent reads only what it needs. One work item =
one PR (a migration that creates or changes RLS is always its own item; sibling command functions on the same table
may share a PR, D-052, D-213), built in small committed steps. Its
*Progress* section is the shared memory of the agents (D-212): the plan, the step reached, **Next**, Gordon's answers
and any handoff, so Claude Code, Codex or OpenCode can continue it from any point (AGENTS.md › Sessions).

## Where they live

`docs/delivery/work-items/m<N>/M<N>.<n>-<short-name>.md`; a roadmap row split into several PRs uses letters
(`M1.4a`, `M1.4b`, …) and the folder's `README.md` lists the items in build order with their dependencies. M0–M14 have work-item coverage. Umbrella handoffs must be split into PR-ready children when D-052 requires it. For later milestones without a set, the first
session of the milestone writes its items from `docs/delivery/roadmap/m<N>.md` in one docs PR (title
`docs(work-items): m<N>`), using `TEMPLATE.md`. Gordon reviews that PR before building starts.

## How to write one

- Split roadmap rows so that each item fits one PR (< ~400 changed lines, not counting generated files and
  lockfiles) and 2–4 steps of at most ~150 lines each. A row that needs more becomes lettered items (`M0.5a`, `M0.5b`).
- **Read** lists only the files (and sections) the item needs — contracts first, then features, then
  architecture, then experiences/design.
- **Contract changes** say exactly which files change first.
- **Tests** name the test files and cases, including the mandatory isolation, layer and authz tests.
- **Done when** is checkable by a reviewer without running the agent's head: commands, screenshots, test names.
- **Open questions** link to `open-questions.md`; a blocking question stops the item.

## Status

Each item file has a `Status:` line (`TODO`, `IN PROGRESS`, `IN REVIEW`, `DONE`, `BLOCKED (Q-xxx)`), and its roadmap row
always says the same (D-227):

- The first commit of an item's branch sets it to `IN PROGRESS` in both places.
- The PR that completes the item (its last, when it has several) sets `Status: DONE (#n)`, ticks the Done-when boxes and
  sets the roadmap row to `DONE (#n)` in its own last commit, so merging it completes the item. No later PR has to.
- A `SPLIT` row becomes `DONE` in the PR that completes its last lettered item. The milestone's heading is `TODO` until
  a row starts, then `IN PROGRESS`, and `DONE` when every row is `DONE` or `MOVED`.
- From M0.0c, `pnpm agent:status` warns about a merged item that is not `DONE`, and `pnpm test` fails when a row, its
  item and the milestone heading disagree.
