# Claude Code in the Veryheard repository

@AGENTS.md

`AGENTS.md` binds every agent (Claude Code, Codex, OpenCode; D-212). This file adds only what is specific to Claude
Code; Codex and OpenCode have their equivalents in `docs/agents/README.md`.

- **Start every session** with `pnpm agent:status` and AGENTS.md §0: the last step may have been done by Codex or
  OpenCode, and the work item's *Progress* section says what comes next.
- **Model and effort** (D-191): Sonnet at `high` by default, `medium` for docs and small fixes. Switch to Opus
  (`/model opus`) at `xhigh` for migrations, RLS, command functions, auth, billing, AI safety and security work, and
  whenever Sonnet fails the same step twice; switch back when the risky part is done.
- **Subagents**: `reviewer` (Sonnet, `high`) and `security-reviewer` (Opus, `xhigh`) in `.claude/agents/`; both follow
  `docs/agents/prompts/`. Brief them with the work item, the diff range and the checklist; one full review, then only
  the fix commits (`docs/delivery/runbooks/agents.md` › *Keeping cost down*).
- **Context**: `/clear` after each merged PR and after every 3–4 committed steps; nothing is lost, because the work
  item's *Progress* section holds the state.
- **Prompts**: `.claude/settings.json` and the guard hook (`.claude/hooks/guard.mjs`) decide what runs, asks Gordon or
  is blocked (D-188, D-211). Only the main session runs a step that asks him; subagents hand those back.
- **Never** edit `.claude/settings.json` or `.claude/hooks/`, or look for another way to run a command the guard
  blocked or Gordon refused: the block is the answer; propose the change to Gordon (D-169, D-188).
