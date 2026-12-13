# Cost and milestone-size audit (2026-12-13)

Gordon spent about a week of Claude Code usage on M0.0–M0.4. This audit reads the git history to find where that went
and what changes. Token counts are not in the repository, so the evidence is the work itself: PR sizes, commits,
review rounds and the model settings in force.

## What M0 cost so far

| Item | PRs | Commits on branches | Lines added (no lockfiles) | Budget per PR |
|---|---|---|---|---|
| M0.0 repository and agent guardrails | 2 (+ #17, #19 later) | ~35 | guard alone: 1,195 + 739 test lines | ~400 |
| M0.1 monorepo | 1 | 14 | 1,200 | ~400 |
| M0.2 Supabase foundation | 2 (+ #10) | 22 | ~1,750 | ~400 |
| M0.3 request pipeline tables | 1 | 12 | 906 | ~400 |
| M0.4 Django API skeleton + 4 spikes | 4 | 59 | ~7,000 (#13 alone: 4,438 in 64 files) | ~400 |

In nine days: 17 merged PRs, about 170 commits across all branches, 26 new decisions (D-186 to D-211; D-207 → D-208 →
D-209 is a chain of amendments made within one day), and 21 commits about the guard.

## Where the usage went, largest first

1. **Work items far larger than one PR.** M0.4 was one item that held ten PR-sized pieces (auth, the per-request role,
   errors, idempotency, throttles, Turnstile, headers, jobs, `safe_fetch`, the drift check) plus four spikes. A long
   session is the most expensive shape of work: every turn sends the whole conversation again, so the last hour of a
   5,000-line session carries every diff, test run and review before it. The same work in ten short sessions costs a
   fraction.
2. **Opus at `xhigh` on most of M0.** D-191 sends migrations, command functions, auth, security and CI work to Opus
   at `xhigh` and adds `security-reviewer` (Opus, `xhigh`) for anything under `.claude/`, `.github/`, `scripts/` or
   `supabase/`. In M0 that is nearly every PR, so the most expensive setting became the default.
3. **The guard became a project of its own.** 1,900 lines of shell parsing and three rounds of adversarial security
   review, each finding another bypass, then two more PRs (#17, #19). The guard calls itself "a seatbelt, not a
   sandbox", and that is right: it cannot be finished, because any allowed tool (`pnpm`, `uv run`, `node`) can do what
   it never sees. The real backstop is branch protection, which waits on GitHub Pro (Q-056).
4. **Full ceremony on every PR.** Plan → wait → tests → build → draft PR → CI → `reviewer` → `security-reviewer` →
   fixes → re-check → Gordon → fixes → re-check. It is the right loop for RLS and auth; for a lint config or a docs fix
   it costs more than the change.
5. **Decision churn.** A decision touches several documents; recording implementation details as decisions (and then
   amending them) multiplies doc edits that every later session may read.
6. **Long hand-written prompts.** Each prompt had to carry context because the session did not. With state in the work
   item, a prompt is one line.

M1 has the opposite shape: 62 small items, each a full ceremony, because D-052 makes every command function its own PR.

## What changes now (this branch, D-212)

- State lives in the work item's *Progress* section and in small pushed commits, so sessions can be short and any
  agent can continue (AGENTS.md › Sessions). Steps are at most ~150 lines; a fresh session every 3–4 steps.
- `pnpm agent:status` tells a new session where things stand in one short output instead of a round of exploring.
- Codex and OpenCode run under the same rules and guard, so the work can move to whichever agent has budget, and a
  different agent can do the review.

## Recommendations for Gordon to decide

| # | Change | Saves | Risk |
|---|---|---|---|
| R1 | Split every remaining M0 row into items of ≤400 lines and 2–4 steps before building it (M0.5 below) | Large | None |
| R2 | Amend D-191: `security-reviewer` only for RLS, command functions, auth, two-step, billing, webhooks, uploads and AI safety, not for CI, scripts or tooling; Opus at `high`, `xhigh` only for RLS and auth | Large | Low: `reviewer` still checks CI and scripts |
| R3 | Freeze the guard: fix only bugs that block real work, no more bypass hunting; buy GitHub Pro for branch protection (Q-056) | Medium | Lower than today: branch protection is a real barrier |
| R4 | Cross-agent review: Codex reviews what Claude Code built, and the other way round | Medium | None; a second model is a stronger review |
| R5 | Amend D-052 for M1: sibling command functions on the same table share one PR up to ~400 lines (for example M1.5c, M1.5d and M1.5i); migrations that change RLS stay alone | Large in M1 (62 → about 30 PRs) | Low |
| R6 | Record a decision only when it changes a rule, a contract or product behaviour; everything else goes in the work item | Small, steady | None |

## M0.5 split (proposed)

The `Done when` of M0.5 asks the three web apps to import the client, but they arrive in M0.6; that check moves to M0.6.

| Item | What it does | Size | Claude Code | Codex | Review |
|---|---|---|---|---|---|
| M0.5a Contract lint and bundle | `redocly.yaml` with the five rules; `pnpm contracts:lint` and `contracts:bundle`; the existing `openapi.yaml` passes | ~200 | Sonnet, `medium` | `medium` | `reviewer` |
| M0.5b TypeScript client | `@hey-api/openapi-ts` into `packages/api-client` (generated, committed); `pnpm codegen`; the client compiles in strict mode | ~100 plus generated | Sonnet, `high` | `medium` | `reviewer` |
| M0.5c `contracts:check` in CI | `oasdiff` breaking check against `origin/develop`, drift test, stale-client check; the `contracts` job joins `ci-ok` (ends D-196); each failure proven once | ~150 | Sonnet, `high` | `medium` | `reviewer`, plus `security-reviewer` (workflow change) |

Question for M0.5c: `oasdiff` is a Go binary, so it needs a pinned, checksummed install in CI under D-124.

Rough splits for the rest of M0, to be written as items before each is built: M0.6 into four (customer app with env
validation and CSP; workspace and console scaffolds; Supabase SSR session; Turnstile and the i18n lint), M0.8 into two
(webhook ingest with its migration; the auth email hook), M0.9 into three (Sentry in three runtimes; uptime and
`security.txt`; Cloudflare and Vercel firewall, mostly Gordon's dashboard work), M0.10 into three, M0.11 into three
(one shell per app).
