// OpenCode guard for Veryheard (D-212): asks the shared guard (.claude/hooks/guard.mjs, through .agents/guard/) about
// every shell command, edit, read and Supabase or Vercel MCP call, so OpenCode obeys the same rules as Claude Code.
//   OpenCode V2: the permission "evaluate" hook can deny or ask before a call runs (a deny in opencode.jsonc is final
//   and never reaches it).
//   OpenCode V1: tool.execute.before throws to block; it cannot ask, so a step for Gordon is handed back to him.
// The rules in opencode.jsonc are the declarative half and work even if this plugin fails to load.
// Agents may not edit this file; Gordon changes it by hand.
import { spawnSync } from 'node:child_process';
import { check, handBack } from '../../.agents/guard/adapter.mjs';
import { strictest, v1Calls, v2Calls } from '../../.agents/guard/opencode.mjs';

// The repository root above the first folder path given; anything that is not a path (V2's ctx.worktree is an API
// object) is skipped, so a changed context can never stop the guard from loading.
function repoRoot(...dirs) {
  const dir = dirs.find((d) => typeof d === 'string' && d !== '') ?? process.cwd();
  const top = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: dir, encoding: 'utf8' });
  return top.status === 0 ? top.stdout.trim() : dir;
}
const blocked = (reason) =>
  `Blocked by the Veryheard guard: ${reason}. Never allowed; tell Gordon what you need instead.`;

export default {
  id: 'veryheard-guard',

  async setup(ctx) {
    // V2 context: the folder is ctx.location.directory (https://opencode.ai/docs/build/plugins/server, "Context").
    const root = repoRoot(ctx?.location?.directory, ctx?.location?.project?.directory);
    await ctx.permission.hook('evaluate', (event) => {
      let d;
      try {
        d = strictest(v2Calls(event).map((call) => check(call, root)));
      } catch {
        d = { decision: 'deny', reason: 'the guard could not check this call' }; // fail closed, like the Codex hook
      }
      if (!d) return;
      if (d.decision === 'deny') {
        event.effect = 'deny';
        event.message = blocked(d.reason);
      } else if (d.decision === 'ask') {
        event.effect = 'ask';
        event.message = `Veryheard guard (D-188): ${d.reason}. Approve only if you expected this step.`;
      } else if (d.decision === 'allow' && event.effect === 'ask') {
        event.effect = 'allow';
      }
    });
  },

  async server(input) {
    const root = repoRoot(input?.worktree, input?.directory);
    return {
      'tool.execute.before': async (call, output) => {
        const d = strictest(v1Calls(call?.tool, output?.args).map((c) => check(c, root)));
        if (d?.decision === 'deny') throw new Error(blocked(d.reason));
        if (d?.decision === 'ask') throw new Error(handBack(d.reason, 'OpenCode'));
      },
    };
  },
};
