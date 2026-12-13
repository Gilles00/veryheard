// OpenCode tool calls described for the shared guard (D-212). Used by .opencode/plugins/veryheard-guard.js.
import { patchFiles } from './adapter.mjs';

const ORDER = { deny: 3, ask: 2, allow: 1 };
// The strictest of several guard answers (deny > ask > allow > none).
export function strictest(answers) {
  let best = null;
  for (const a of answers) if (a && (!best || ORDER[a.decision] > ORDER[best.decision])) best = a;
  return best;
}

// OpenCode names an MCP tool `<server>_<tool>`; the guard expects Claude Code's `mcp__<server>__<tool>`. Only Supabase
// and Vercel tools matter to the guard (D-211), so only they are renamed.
function mcpName(name) {
  const m = /^(.*?(?:supabase|vercel)[^_]*)_(.+)$/i.exec(String(name ?? ''));
  return m ? `mcp__${m[1]}__${m[2]}` : null;
}

const list = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]).map(String);

// OpenCode V2 permission event ({ action, resources, metadata }) → guard calls.
export function v2Calls(event) {
  const action = String(event?.action ?? '');
  const resources = list(event?.resources);
  if (action === 'shell') return resources.map((command) => ({ kind: 'shell', command }));
  if (action === 'edit') return [{ kind: 'edit', files: resources }];
  if (action === 'read') return [{ kind: 'read', files: resources }];
  const tool = mcpName(action);
  if (tool) {
    const md = event?.metadata ?? {};
    return [{ kind: 'mcp', tool, args: md.input ?? md.args ?? md }];
  }
  return [];
}

// OpenCode V1 tool.execute.before (tool name, output.args) → guard calls.
export function v1Calls(tool, args = {}) {
  const t = String(tool ?? '');
  if (t === 'bash') return [{ kind: 'shell', command: args.command }];
  if (['edit', 'write', 'multiedit'].includes(t)) return [{ kind: 'edit', files: list(args.filePath ?? args.path) }];
  if (t === 'patch' || t === 'apply_patch') return [{ kind: 'edit', files: patchFiles(args.patchText ?? args.patch) }];
  if (t === 'read') return [{ kind: 'read', files: list(args.filePath ?? args.path) }];
  const mcp = mcpName(t);
  return mcp ? [{ kind: 'mcp', tool: mcp, args }] : [];
}
