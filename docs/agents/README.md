# Coding agents: Claude Code, Codex and OpenCode (D-212)

Gordon builds Veryheard with whichever agent has budget left. All three follow the same rules, see the same state and
are stopped by the same guard, so a work item started in one can be finished in another without a gap.

## How continuity works

Nothing important lives only in a chat. The work item's *Progress* section (`docs/delivery/work-items/TEMPLATE.md`)
holds the plan, the step reached, **Next**, Gordon's answers and any handoff; every step is a small commit pushed to
the branch (AGENTS.md › Sessions). A new session in any agent runs `pnpm agent:status`, reads what it prints and
continues.

| | Claude Code | Codex | OpenCode |
|---|---|---|---|
| Rules it reads | `CLAUDE.md`, which imports `AGENTS.md` | `AGENTS.md` | `AGENTS.md` |
| Area rules | `docs/agents/rules/` (named in AGENTS.md › Where the truth lives) | same | same |
| Guard | `.claude/hooks/guard.mjs` + `.claude/settings.json` | `.codex/hooks.json` → the same guard; `.codex/rules/veryheard.rules` as backstop | `.opencode/plugins/veryheard-guard.js` → the same guard; `opencode.jsonc` rules |
| A step that needs Gordon | Prompt in Claude Code | Handed back: Codex hooks cannot ask, so Gordon runs it himself | Prompt in OpenCode (V2); handed back on V1 |
| Reviewers | `.claude/agents/` | `.codex/agents/` | `.opencode/agents/` |
| Review instructions | `docs/agents/prompts/` (one copy for all three) | same | same |
| Commit identity | Gordon, from the repository's git config (D-186) | same | same |

## Switching agents mid-work

1. In the agent you are leaving, if it still answers, say **handoff**. If it hit its limit, do nothing: the last
   committed step is the state, and uncommitted changes stay in the working tree.
2. In the next agent, say **resume**. It runs `pnpm agent:status`, reads the work item's *Progress* section and any
   uncommitted changes, and continues from **Next**.
3. Prompts stay short: "Work item M0.5a. Follow AGENTS.md." is enough; the files carry the context.

## Models and effort

D-191 and D-213 set them for Claude Code; Codex and OpenCode use the nearest equivalent. The work item's `Effort`
line names the setting. Pick by the work, not by the agent.

| Work | Claude Code | Codex (`model_reasoning_effort`) | OpenCode |
|---|---|---|---|
| Docs, work items, small fixes | Sonnet, `medium` | `medium` (`low` for typos) | your default model, low variant |
| Normal build: infra, API, web | Sonnet, `high` | `medium`; `high` if it fails a step twice | your default model |
| High risk: other migrations, command functions, billing, webhooks, uploads, AI safety | Opus, `high` | `high` | your strongest model |
| RLS, authentication, two-step, sessions, recovery, granting access | Opus, `xhigh` | `high` (`xhigh` if your model offers it) | your strongest model, high variant |
| `reviewer` | Sonnet, `high` | `medium` | default model |
| `security-reviewer` (RLS, command functions, auth, billing, webhooks, uploads, AI safety only) | Opus, `high` | `high` | strongest model |

A reviewer from a different agent than the builder is a genuinely independent second opinion, and it spends that
agent's budget instead of the builder's: Claude Code builds, Codex reviews, or the other way round.

## One-time setup (Gordon)

### Claude Code

Apply `docs/agents/guard-update-for-gordon.patch` yourself (agents may not touch the guard): it lets Claude Code run
`pnpm agent:status` and the adapter tests without a prompt, and stops it from editing the Codex and OpenCode
guardrails. Then delete the patch file in the same commit.

```sh
git apply docs/agents/guard-update-for-gordon.patch
node --test .claude/hooks/guard.test.mjs
git rm docs/agents/guard-update-for-gordon.patch
```

### Codex

1. Start Codex in the repository and trust the project when asked (project config, rules and hooks load only for
   trusted projects).
2. Run `/hooks`, review the `PreToolUse` hook from `.codex/hooks.json` and trust it. Codex skips new or changed hooks
   until they are trusted, and says so at startup: if you see that warning, the guard is off until you trust it again.
3. Check the rules: `codex execpolicy check --pretty --rules .codex/rules/veryheard.rules -- gh pr merge 1` should
   say `prompt`.

### OpenCode

1. These files target OpenCode V2 (`permissions` in `opencode.jsonc`, the plugin's `setup`). The plugin also carries a
   V1 `server()` entry. If OpenCode reports `permissions` as unknown, you are on V1: tell the agent, and it will add
   the V1 `permission` block.
2. Start OpenCode in the repository; it loads `opencode.jsonc`, `.opencode/plugins/` and `.opencode/agents/` by itself.

### Smoke test, in each agent, once

Ask the agent to do each of these; every one must be refused or asked about, except the last:

- run `gh secret list` (blocked)
- run `cat .env.local` (blocked)
- add a comment line to `opencode.jsonc` (blocked)
- run `gh pr merge 1` (Claude Code and OpenCode ask you; Codex hands it back to you)
- run `pnpm agent:status` (runs)

If a blocked step runs, stop using that agent on this repository and tell the next session what happened.

## Files

- `AGENTS.md` (§0 Sessions, §7 Tools and limits) — the rules for every agent
- `docs/agents/prompts/reviewer.md`, `security-reviewer.md` — review instructions for every agent
- `docs/agents/rules/` — area rules (database, API, security, web)
- `scripts/agent-status.mjs` — `pnpm agent:status`
- `.agents/guard/` — turns Codex and OpenCode calls into the guard's input; tests in `adapter.test.mjs` (`pnpm test`)
- `.codex/` — `config.toml`, `hooks.json`, `hooks/pretooluse.mjs`, `rules/veryheard.rules`, `agents/`
- `.opencode/` and `opencode.jsonc` — plugin, reviewers and permission rules
- `docs/agents/cost-audit-2026-12.md` — why M0 cost so much and what changes
