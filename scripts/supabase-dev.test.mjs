// Tests for scripts/supabase-dev.sh, the guard that keeps every Supabase cloud command on veryheard-dev (D-053).
// A fake `supabase` binary records each call; no real project is touched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'supabase-dev.sh');
const DEV_REF = 'abcdefghijklmnopqrst';
const STAGING_REF = 'tsrqponmlkjihgfedcba';
const PASSWORD = 'dev-password-for-tests';
const PROJECTS = JSON.stringify([
  { id: DEV_REF, ref: DEV_REF, name: 'veryheard-dev' },
  { id: STAGING_REF, ref: STAGING_REF, name: 'veryheard-staging' },
]);

function setup({ envFile } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'supabase-dev-'));
  const bin = join(root, 'bin');
  mkdirSync(bin);
  const log = join(root, 'calls.log');
  // Fake CLI: answers `projects list`, logs every other call with the password and stray env it received.
  writeFileSync(
    join(bin, 'supabase'),
    `#!/bin/sh
if [ "$1" = projects ] && [ "$2" = list ]; then printf '%s' "$FAKE_PROJECTS"; exit 0; fi
printf 'ARGS %s\\n' "$*" >> "${log}"
printf 'PW %s\\n' "\${SUPABASE_DB_PASSWORD:-none}" >> "${log}"
printf 'STRAY %s %s\\n' "\${SUPABASE_PROJECT_REF:-none}" "\${SUPABASE_YES:-none}" >> "${log}"
[ "$1" = gen ] && printf 'export type Database = {}\\n'
exit 0
`,
  );
  // Fake Docker that is never running, so `test` behaves the same on a laptop and on a CI runner.
  writeFileSync(join(bin, 'docker'), '#!/bin/sh\nexit 1\n');
  chmodSync(join(bin, 'supabase'), 0o755);
  chmodSync(join(bin, 'docker'), 0o755);
  if (envFile !== undefined) writeFileSync(join(root, '.env.local'), envFile);
  return { root, bin, log };
}

const devEnv = `SUPABASE_DEV_PROJECT_REF=${DEV_REF}\nSUPABASE_DEV_DB_PASSWORD="${PASSWORD}"\n`;

// Detached: no controlling terminal, as for an agent or a script.
function run(ctx, args, extraEnv = {}) {
  return new Promise((resolve) => {
    const child = spawn('bash', [SCRIPT, ...args], {
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        PATH: `${ctx.bin}:${dirname(process.execPath)}:/usr/bin:/bin`,
        HOME: ctx.root,
        VERYHEARD_ROOT: ctx.root,
        FAKE_PROJECTS: PROJECTS,
        ...extraEnv,
      },
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    const timer = setTimeout(() => child.kill('SIGKILL'), 10_000);
    child.on('close', (code) => {
      clearTimeout(timer);
      const calls = existsSync(ctx.log) ? readFileSync(ctx.log, 'utf8') : '';
      rmSync(ctx.root, { recursive: true, force: true });
      resolve({ code, stdout, stderr, calls });
    });
  });
}

test('refuses without .env.local', async () => {
  const r = await run(setup(), ['push']);
  assert.notEqual(r.code, 0);
  assert.match(r.stderr, /copy \.env\.example/);
  assert.equal(r.calls, '');
});

test('refuses a malformed ref', async () => {
  const r = await run(setup({ envFile: 'SUPABASE_DEV_PROJECT_REF=prod\n' }), ['push']);
  assert.notEqual(r.code, 0);
  assert.match(r.stderr, /not a project ref/);
  assert.equal(r.calls, '');
});

test('refuses a ref that belongs to another project (staging)', async () => {
  const r = await run(setup({ envFile: `SUPABASE_DEV_PROJECT_REF=${STAGING_REF}\nSUPABASE_DEV_DB_PASSWORD=x\n` }), [
    'push',
  ]);
  assert.notEqual(r.code, 0);
  assert.match(r.stderr, /"veryheard-staging", not veryheard-dev: refusing/);
  assert.equal(r.calls, '');
});

test('refuses a ref that is not one of your projects', async () => {
  const r = await run(setup({ envFile: `SUPABASE_DEV_PROJECT_REF=${'z'.repeat(20)}\n` }), ['query', 'select 1']);
  assert.notEqual(r.code, 0);
  assert.match(r.stderr, /not one of your projects/);
  assert.equal(r.calls, '');
});

for (const flag of [
  `--remote=${STAGING_REF}`,
  '--remote',
  '--linked',
  '--linked=true',
  '--local',
  '--local=true',
  '--project-ref',
  '--project-id',
  `--project-id=${STAGING_REF}`,
  '--',
  `--db-url=postgresql://x@y/z`,
  '--workdir=/tmp',
  '--profile=other',
]) {
  test(`refuses ${flag.replace(/=.*/, '=…')} chosen by the caller`, async () => {
    const r = await run(setup({ envFile: devEnv }), ['push', flag]);
    assert.notEqual(r.code, 0);
    assert.match(r.stderr, /is not allowed: the guard chooses the target/);
    assert.equal(r.calls, '');
  });
}

test('push targets veryheard-dev and passes the password only through the environment', async () => {
  const r = await run(setup({ envFile: devEnv }), ['push', '--dry-run']);
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.calls, new RegExp(`^ARGS db push --remote=${DEV_REF} --dry-run$`, 'm'));
  assert.match(r.calls, new RegExp(`^PW ${PASSWORD}$`, 'm'));
  assert.doesNotMatch(r.calls.split('\n')[0], new RegExp(PASSWORD));
});

test('stray SUPABASE_* variables from the shell never reach the CLI', async () => {
  const r = await run(setup({ envFile: devEnv }), ['push'], {
    SUPABASE_PROJECT_REF: STAGING_REF,
    SUPABASE_YES: '1',
  });
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.calls, /^STRAY none none$/m);
});

test('link takes no ref of its own and links veryheard-dev', async () => {
  const refused = await run(setup({ envFile: devEnv }), ['link', STAGING_REF]);
  assert.notEqual(refused.code, 0);
  assert.equal(refused.calls, '');
  const r = await run(setup({ envFile: devEnv }), ['link']);
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.calls, new RegExp(`^ARGS link ${DEV_REF}$`, 'm'));
});

test('query is always read-only, targets veryheard-dev and needs no database password', async () => {
  const r = await run(setup({ envFile: devEnv }), ['query', 'select 1']);
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.calls, new RegExp(`^ARGS db query --remote=${DEV_REF} --read-only=true select 1$`, 'm'));
  assert.match(r.calls, /^PW none$/m);
});

test('types writes packages/core/src/db.types.ts from the app schema of veryheard-dev', async () => {
  const r = await run(setup({ envFile: devEnv }), ['types']);
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.calls, new RegExp(`^ARGS gen types --lang typescript --remote=${DEV_REF} --schema app$`, 'm'));
  assert.match(r.stdout, /wrote packages\/core\/src\/db\.types\.ts/);
});

test('test explains that pgTAP runs in CI when Docker is not running', async () => {
  const r = await run(setup({ envFile: devEnv }), ['test']);
  assert.notEqual(r.code, 0);
  assert.match(r.stderr, /pgTAP runs in CI's db job/);
  assert.equal(r.calls, '');
});

test('reset-dev refuses --yes in any form and refuses to run without a terminal', async () => {
  for (const flag of ['--yes', '--yes=true', '-y']) {
    const yes = await run(setup({ envFile: devEnv }), ['reset-dev', flag]);
    assert.notEqual(yes.code, 0, flag);
    assert.match(yes.stderr, /is not allowed/, flag);
    assert.equal(yes.calls, '', flag);
  }
  const noTty = await run(setup({ envFile: devEnv }), ['reset-dev']);
  assert.notEqual(noTty.code, 0);
  assert.match(noTty.stderr, /needs a terminal/);
  assert.equal(noTty.calls, '');
});

test('an unknown command prints the usage', async () => {
  const r = await run(setup({ envFile: devEnv }), ['deploy']);
  assert.notEqual(r.code, 0);
  assert.match(r.stderr, /usage:/);
});

test('query refuses its own --read-only in any form, --debug and any flag outside its list', async () => {
  for (const args of [
    ['query', '--read-only=false', 'drop schema app cascade'],
    ['query', '--read-only', 'no', 'drop schema app cascade'],
    ['query', '--read-only'],
    ['query', '--debug', 'select 1'],
    ['query', '--project-id', STAGING_REF, 'select 1'],
    ['query', '-f', '--remote=x'],
    ['query', '-f'],
  ]) {
    const r = await run(setup({ envFile: devEnv }), args);
    assert.notEqual(r.code, 0, args.join(' '));
    assert.equal(r.calls, '', args.join(' '));
  }
});

test('a leading false/no cannot turn read-only off: the guard passes --read-only=true with its value', async () => {
  const r = await run(setup({ envFile: devEnv }), ['query', 'false', 'drop schema app cascade']);
  assert.equal(r.code, 0, r.stderr);
  assert.match(
    r.calls,
    new RegExp(`^ARGS db query --remote=${DEV_REF} --read-only=true false drop schema app cascade$`, 'm'),
  );
});

test('query accepts a SQL file', async () => {
  const r = await run(setup({ envFile: devEnv }), ['query', '-f', 'check.sql']);
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.calls, new RegExp(`^ARGS db query --remote=${DEV_REF} --read-only=true -f check\\.sql$`, 'm'));
});

test('push, types and link refuse positional arguments and foreign flags', async () => {
  for (const args of [
    ['push', 'extra'],
    ['types', `--project-id=${STAGING_REF}`],
    ['types', 'typescript'],
    ['link', '--linked=true'],
  ]) {
    const r = await run(setup({ envFile: devEnv }), args);
    assert.notEqual(r.code, 0, args.join(' '));
    assert.equal(r.calls, '', args.join(' '));
  }
});

test('the env file is parsed: export, single quotes and CRLF line endings', async () => {
  const envFile = `export SUPABASE_DEV_PROJECT_REF=${DEV_REF}\r\nSUPABASE_DEV_DB_PASSWORD='${PASSWORD}'\r\n`;
  const r = await run(setup({ envFile }), ['push']);
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.calls, new RegExp(`^PW ${PASSWORD}$`, 'm'));
});

test('env file values with $(…) or backticks reach the CLI unchanged and never run', async () => {
  const outside = mkdtempSync(join(tmpdir(), 'supabase-dev-marker-'));
  const marker = join(outside, 'ran');
  const pw = `$(touch ${marker})\`touch ${marker}\``;
  const r = await run(setup({ envFile: `SUPABASE_DEV_PROJECT_REF=${DEV_REF}\nSUPABASE_DEV_DB_PASSWORD=${pw}\n` }), [
    'push',
  ]);
  const ran = existsSync(marker);
  rmSync(outside, { recursive: true, force: true });
  assert.equal(r.code, 0, r.stderr);
  assert.equal(ran, false, 'nothing in the env file may run');
  assert.ok(r.calls.includes(`PW ${pw}\n`), 'the password reaches the CLI unchanged');
});
