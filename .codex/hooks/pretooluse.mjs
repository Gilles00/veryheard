#!/usr/bin/env node
// Codex PreToolUse hook for Veryheard (D-212): asks the shared guard (.claude/hooks/guard.mjs, through
// .agents/guard/adapter.mjs) about every shell command, patch and MCP call, in the main session and in subagents.
//   deny  → exit 2; Codex blocks the call and shows the reason.
//   ask   → exit 2 too: Codex hooks cannot ask (PreToolUse "ask" is not supported), so the agent hands the step to
//           Gordon instead of running it.
//   allow or nothing → exit 0; Codex's own approval policy and sandbox (.codex/config.toml) decide.
// A crash or unreadable input exits non-zero, and `|| exit 2` in .codex/hooks.json turns that into a block.
// Agents may not edit this file; Gordon changes it by hand.
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { check, handBack, patchFiles } from '../../.agents/guard/adapter.mjs';

const PATCH = /^\*\*\* Begin Patch/m;
// Codex has sent a command as a string and as argv (["bash", "-lc", "<line>"]); the guard wants the line.
const line = (v) =>
  Array.isArray(v)
    ? v.length >= 3 && /^-[a-z]*c$/.test(String(v.at(-2)))
      ? String(v.at(-1))
      : v.map(String).join(' ')
    : v;

// Codex tool names differ across versions (Bash, shell, exec_command, apply_patch, …), so the call is read from its
// input, never only its name: a command is a shell line (the adapter also checks a patch inside it), a patch is an
// edit, a file path is a read or an edit. Only an input with none of these has nothing for the guard to check.
function codexCall(input) {
  const tool = String(input.tool_name ?? '');
  const ti = input.tool_input ?? {};
  if (tool.startsWith('mcp__')) return { kind: 'mcp', tool, args: ti };
  if (tool === 'apply_patch') return { kind: 'edit', files: patchFiles(ti.command ?? ti.patch ?? ti.input) };
  const command = line(ti.command ?? ti.cmd);
  if (command != null) return { kind: 'shell', command: String(command) };
  const patch = [ti.patch, ti.input].find((v) => typeof v === 'string' && PATCH.test(v));
  if (patch) return { kind: 'edit', files: patchFiles(patch) };
  const file = ti.file_path ?? ti.filePath ?? ti.path;
  if (file != null) return { kind: /read|view/i.test(tool) ? 'read' : 'edit', files: [String(file)] };
  return null;
}

export function codexDecision(input, root) {
  const call = codexCall(input);
  if (!call) return null;
  const d = check(call, root);
  if (d?.decision === 'deny')
    return { block: `Blocked by the Veryheard guard: ${d.reason}. Never allowed; tell Gordon what you need instead.` };
  if (d?.decision === 'ask') return { block: handBack(d.reason, 'Codex') };
  return null;
}

function main() {
  let input;
  try {
    input = JSON.parse(readFileSync(0, 'utf8') || '{}');
  } catch {
    process.stderr.write('pretooluse.mjs: could not read the hook input; blocking to be safe.\n');
    process.exit(2);
  }
  const top = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: input.cwd ?? process.cwd(), encoding: 'utf8' });
  const root = top.status === 0 ? top.stdout.trim() : (input.cwd ?? process.cwd());
  const d = codexDecision(input, root);
  if (d) {
    process.stderr.write(`${d.block}\n`);
    process.exit(2);
  }
  process.exit(0);
}

if (process.argv[1]?.endsWith('pretooluse.mjs')) main();
