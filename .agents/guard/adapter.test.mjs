// Tests for the Codex and OpenCode guard adapters (D-212): `node --test .agents/guard/adapter.test.mjs`.
// The rules themselves are tested in .claude/hooks/guard.test.mjs; these check that each agent's calls reach them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { check, patchFiles } from './adapter.mjs';
import { strictest, v1Calls, v2Calls } from './opencode.mjs';
import { codexDecision } from '../../.codex/hooks/pretooluse.mjs';
import plugin from '../../.opencode/plugins/veryheard-guard.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const codex = (tool_name, tool_input) => codexDecision({ tool_name, tool_input, cwd: root }, root);
const patch = (file) => `*** Begin Patch\n*** Update File: ${file}\n@@\n-a\n+b\n*** End Patch\n`;

test('patchFiles reads every file a patch touches', () => {
  const p =
    '*** Begin Patch\n*** Add File: a.md\n+x\n*** Update File: b.md\n*** Move to: c.md\n*** Delete File: d.md\n';
  assert.deepEqual(patchFiles(p), ['a.md', 'b.md', 'c.md', 'd.md']);
});

test('Codex: never-allowed commands are blocked, also when wrapped', () => {
  for (const cmd of ['gh secret list', 'bash -c "gh secret set X"', 'git commit --no-verify -m x', 'cat .env.local']) {
    assert.match(codex('Bash', { command: cmd })?.block ?? '', /Blocked by the Veryheard guard/, cmd);
  }
  assert.match(codex('Bash', { command: 'git -c user.name=Bot commit -m x' })?.block ?? '', /Blocked/);
});

test('Codex: steps that need Gordon are handed back, not run', () => {
  for (const cmd of ['gh pr merge 12', 'git push origin develop', 'supabase db push']) {
    assert.match(codex('Bash', { command: cmd })?.block ?? '', /Needs Gordon's approval/, cmd);
  }
});

test('Codex: routine commands pass to Codex approvals', () => {
  for (const cmd of [
    'git status',
    'pnpm test',
    'cat .codex/hooks.json',
    'node --test .agents/guard/adapter.test.mjs',
  ]) {
    assert.equal(codex('Bash', { command: cmd }), null, cmd);
  }
});

test('Codex: patches to guardrails, secrets and generated files are blocked', () => {
  for (const f of [
    '.claude/hooks/guard.mjs',
    '.claude/settings.json',
    '.codex/hooks.json',
    '.opencode/plugins/x.js',
    'opencode.jsonc',
    '.agents/guard/adapter.mjs',
    '.env.local',
    'packages/api-client/src/index.ts',
  ]) {
    assert.match(codex('apply_patch', { command: patch(f) })?.block ?? '', /Blocked/, f);
  }
  assert.equal(codex('apply_patch', { command: patch('docs/README.md') }), null);
});

test('Codex: shell writes into the Codex and OpenCode guardrails are blocked', () => {
  for (const cmd of [
    'echo x > .codex/hooks.json',
    'rm -r .opencode',
    "sed -i 's/a/b/' opencode.jsonc",
    'git checkout HEAD~1 -- .agents/guard/adapter.mjs',
  ]) {
    assert.match(codex('Bash', { command: cmd })?.block ?? '', /Blocked/, cmd);
  }
});

test('Codex: a patch run through the shell is checked like apply_patch', () => {
  const viaShell = (f) => `apply_patch <<'P'\n${patch(f)}P`;
  for (const f of ['.codex/hooks.json', '.agents/guard/adapter.mjs', '.claude/hooks/guard.mjs', '.CODEX/hooks.json']) {
    assert.match(codex('Bash', { command: viaShell(f) })?.block ?? '', /Blocked/, f);
  }
  assert.equal(codex('Bash', { command: viaShell('docs/README.md') }), null);
});

test('Codex: calls are read from their input, whatever the tool is named', () => {
  assert.match(codex('shell', { command: ['bash', '-lc', 'gh secret list'] })?.block ?? '', /Blocked/);
  assert.match(codex('exec_command', { cmd: 'gh pr merge 1' })?.block ?? '', /Needs Gordon's approval/);
  assert.match(codex('Write', { file_path: '.codex/hooks.json' })?.block ?? '', /Blocked/);
  assert.match(codex('view_file', { path: '.env' })?.block ?? '', /Blocked/);
  assert.match(codex('edit', { patch: patch('opencode.jsonc') })?.block ?? '', /Blocked/);
  assert.equal(codex('shell', { command: ['bash', '-lc', 'git status'] }), null);
  assert.equal(codex('update_plan', { plan: [] }), null);
});

test('Codex: Supabase MCP reads pass, writes go to Gordon', () => {
  assert.equal(codex('mcp__supabase__execute_sql', { query: 'select 1' }), null);
  assert.equal(codex('mcp__supabase__list_tables', {}), null);
  assert.match(codex('mcp__supabase__execute_sql', { query: 'drop table x' })?.block ?? '', /Needs Gordon's approval/);
  assert.match(codex('mcp__supabase__apply_migration', {})?.block ?? '', /Needs Gordon's approval/);
});

test('OpenCode: V2 events and V1 calls reach the same rules', () => {
  const v2 = (action, resources, metadata) =>
    strictest(v2Calls({ action, resources, metadata }).map((c) => check(c, root)));
  assert.equal(v2('shell', ['gh secret list'])?.decision, 'deny');
  assert.equal(v2('shell', ['gh pr merge 3'])?.decision, 'ask');
  assert.equal(v2('shell', ['git status']), null);
  assert.equal(v2('edit', ['.opencode/plugins/veryheard-guard.js'])?.decision, 'deny');
  assert.equal(v2('edit', [path.join(root, '.claude/hooks/guard.mjs')])?.decision, 'deny');
  assert.equal(v2('read', ['.env'])?.decision, 'deny');
  assert.equal(v2('supabase_execute_sql', [], { input: { query: 'delete from x' } })?.decision, 'ask');
  const v1 = (tool, args) => strictest(v1Calls(tool, args).map((c) => check(c, root)));
  assert.equal(v1('bash', { command: 'gh auth token' })?.decision, 'deny');
  assert.equal(v1('write', { filePath: 'opencode.jsonc' })?.decision, 'deny');
  assert.equal(v1('read', { filePath: 'docs/README.md' }), null);
});

test('OpenCode plugin: V2 hook sets the effect; V1 hook throws', async () => {
  assert.equal(plugin.id, 'veryheard-guard');
  let evaluate;
  // The V2 context shape: the folder is in location, and worktree is an API object, not a path.
  await plugin.setup({
    location: { directory: root, project: { id: 'p', directory: root, canonical: root } },
    worktree: { create() {}, list() {} },
    permission: {
      hook: (name, fn) => {
        if (name === 'evaluate') evaluate = fn;
      },
    },
  });
  const ev = { action: 'shell', resources: ['gh secret list'], effect: 'allow' };
  evaluate(ev);
  assert.equal(ev.effect, 'deny');
  const ok = { action: 'shell', resources: ['pnpm lint'], effect: 'allow' };
  evaluate(ok);
  assert.equal(ok.effect, 'allow');
  const broken = {
    action: 'shell',
    get resources() {
      throw new Error('bad event');
    },
    effect: 'allow',
  };
  evaluate(broken);
  assert.equal(broken.effect, 'deny');
  const hooks = await plugin.server({ directory: root });
  await assert.rejects(
    hooks['tool.execute.before']({ tool: 'bash' }, { args: { command: 'gh pr merge 1' } }),
    /Needs Gordon/,
  );
  await hooks['tool.execute.before']({ tool: 'bash' }, { args: { command: 'git log -1' } });
});

test('Codex hook script: blocks with exit 2 and passes with exit 0', () => {
  const script = path.join(root, '.codex/hooks/pretooluse.mjs');
  const run = (input) => spawnSync('node', [script], { input: JSON.stringify(input), encoding: 'utf8', cwd: root });
  const bad = run({ tool_name: 'Bash', tool_input: { command: 'gh secret list' }, cwd: root });
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /Blocked/);
  assert.equal(run({ tool_name: 'Bash', tool_input: { command: 'git status' }, cwd: root }).status, 0);
  assert.equal(spawnSync('node', [script], { input: 'not json', encoding: 'utf8', cwd: root }).status, 2);
});
