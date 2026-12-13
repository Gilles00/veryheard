// One guard for every agent (D-212). `.claude/hooks/guard.mjs` holds the rules (D-169, D-188, D-211); this module
// turns a Codex or OpenCode tool call into the guard's input and adds the files that guard Codex and OpenCode
// themselves. `.codex/hooks/pretooluse.mjs` and `.opencode/plugins/veryheard-guard.js` call it; neither has rules of
// its own, so the three agents can never drift apart.
// Agents may not edit `.agents/`, `.codex/`, `.opencode/` or `opencode.jsonc`; Gordon changes them by hand.
import path from 'node:path';
import { decide } from '../../.claude/hooks/guard.mjs';

const CONFIG_REASON = 'the Codex and OpenCode guardrails are changed by Gordon only (D-169, D-212)';
// Relative paths (from the repository root) that hold the Codex and OpenCode guardrails, in any case (macOS paths are).
const AGENT_CONFIG = /^(\.agents\/|\.codex\/|\.opencode\/|opencode\.jsonc?$)/i;
// Shell lines that name one of those paths and could change it. Reading them (cat, grep, git diff, node --test) is fine.
const CONFIG_IN_SHELL = /(\.agents\b|\.codex\b|\.opencode\b|opencode\.jsonc?\b)/i;
const WRITES =
  /(>|\b(tee|cp|mv|rm|rmdir|unlink|ln|install|truncate|dd|chmod|touch|patch)\b|\bsed\s+(-[a-zA-Z]*i|--in-place)|\bperl\s+-[a-zA-Z]*i|\bgit\s+(checkout|restore|stash|reset|apply|am|mv|rm|clean)\b|\b(node|python3?|bun|deno|ruby)\s+(-e|-c|--eval)\b)/;

const deny = (reason) => ({ decision: 'deny', reason });

// The files a Codex or OpenCode patch touches ("*** Update File: x", "*** Add File:", "*** Delete File:", "*** Move to:").
export function patchFiles(patch) {
  const out = [];
  for (const m of String(patch ?? '').matchAll(/^\*\*\* (?:(?:Add|Update|Delete) File|Move to): (.+)$/gm)) {
    out.push(m[1].trim());
  }
  return out;
}

function relative(root, file) {
  return path
    .relative(root, path.resolve(root, String(file)))
    .split(path.sep)
    .join('/');
}

// One call, described the same way for every agent:
//   { kind: 'shell', command }            a shell command line
//   { kind: 'edit', files: [...] }        files about to be written, created, moved or deleted
//   { kind: 'read', files: [...] }        files about to be read
//   { kind: 'mcp', tool, args }           an MCP tool, named like Claude Code names it (mcp__<server>__<tool>)
// Returns null (no opinion) or { decision: 'deny' | 'ask' | 'allow', reason }, the strictest answer for the call.
export function check(call, root) {
  const cwd = root;
  if (call.kind === 'shell') {
    const command = String(call.command ?? '');
    const d = decide({ tool_name: 'Bash', tool_input: { command }, cwd });
    if (d?.decision === 'deny') return d;
    if (CONFIG_IN_SHELL.test(command) && WRITES.test(command)) return deny(CONFIG_REASON);
    // A patch run through the shell (`apply_patch <<'EOF' … EOF`) is checked like the apply_patch tool.
    const files = patchFiles(command);
    if (files.length) {
      const e = check({ kind: 'edit', files }, root);
      if (e?.decision === 'deny') return e;
    }
    return d;
  }
  if (call.kind === 'edit' || call.kind === 'read') {
    const tool = call.kind === 'edit' ? 'Edit' : 'Read';
    let strictest = null;
    for (const file of call.files ?? []) {
      if (call.kind === 'edit' && AGENT_CONFIG.test(relative(root, file))) return deny(CONFIG_REASON);
      const d = decide({ tool_name: tool, tool_input: { file_path: String(file) }, cwd });
      if (d?.decision === 'deny') return d;
      strictest ??= d;
    }
    return strictest;
  }
  if (call.kind === 'mcp') return decide({ tool_name: String(call.tool ?? ''), tool_input: call.args ?? {}, cwd });
  return null;
}

// What an agent without an approval prompt in its hooks does with an "ask": it stops and hands the step to Gordon.
export function handBack(reason, agent) {
  return (
    `Needs Gordon's approval: ${reason}. ${agent} cannot show Gordon the guard's prompt, so stop here: tell Gordon the ` +
    'exact command and why, and let him run it himself (D-188, D-212). Do not look for another way to run it.'
  );
}
