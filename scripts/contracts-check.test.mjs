// Tests for `pnpm contracts:check` (M0.5c): each stage's failure stops the check and names its fixing command; the
// breaking-change stage compares the base bundle with oasdiff when it is installed and defers to CI otherwise.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { BASE_BUNDLE, BUNDLE, baseRefFrom, check, stages } from './contracts-check.mjs';

const ORDER = ['lint', 'client', 'drift', 'base bundle', 'breaking'];

/** A runner that records each command and fails the first step matching `failWhen`. */
function fakeRunner(failWhen = () => false, stdout = '') {
  const calls = [];
  const run = (step) => {
    calls.push(step);
    const failed = failWhen(step);
    return { status: failed && !step.capture ? 1 : 0, stdout: failed && step.capture ? stdout : '' };
  };
  return { run, calls };
}

function runCheck({ failWhen, stdout, hasOasdiff = true, baseRef = 'origin/develop' } = {}) {
  const { run, calls } = fakeRunner(failWhen, stdout);
  const logs = [];
  const errors = [];
  const failed = check(stages({ baseRef, hasOasdiff, tmp: '/tmp/vh-test' }), {
    run,
    log: (line) => logs.push(line),
    error: (line) => errors.push(line),
  });
  return { failed, calls, logs, errors: errors.join('\n') };
}

const isCmd = (cmd, first) => (step) => step.cmd?.endsWith(cmd) && (first === undefined || step.args[0] === first);

describe('contracts:check', () => {
  it('runs lint, client, drift, base bundle and breaking in that order and passes', () => {
    const { failed, logs } = runCheck();
    assert.equal(failed, null);
    assert.deepEqual(
      logs.filter((line) => line.startsWith('contracts:check › ')).map((line) => line.slice(18)),
      ORDER,
    );
    assert.equal(logs.at(-1), 'contracts:check passed');
  });

  const failures = [
    ['lint', (s) => s.args?.[1] === 'contracts:lint', /pnpm contracts:lint/],
    ['client', (s) => s.args?.[1] === 'codegen', /pnpm codegen/],
    ['drift', isCmd('uv'), /uv run pytest tests\/test_schema_drift\.py/],
    ['base bundle', isCmd('git', 'archive'), /git fetch origin <branch>.*docs\/contracts\/http\/openapi\.yaml/],
    ['breaking', isCmd('oasdiff'), /additive.*\/v2.*D-060/],
  ];
  for (const [stage, failWhen, fix] of failures) {
    it(`a failure at ${stage} stops the check and names the fix`, () => {
      const { failed, calls, logs, errors } = runCheck({ failWhen });
      assert.equal(failed, stage);
      assert.match(errors, new RegExp(`failed at ${stage}\\.`));
      assert.match(errors, fix);
      const later = ORDER.slice(ORDER.indexOf(stage) + 1);
      for (const name of later) assert.ok(!logs.includes(`contracts:check › ${name}`), `${name} must not run`);
      assert.ok(!calls.slice(0, -1).some(failWhen), 'the failing step is the last one run');
    });
  }

  it('a stale client is any change or new file under packages/api-client, shown before the fix', () => {
    const { failed, calls, errors } = runCheck({
      failWhen: isCmd('git', 'status'),
      stdout: '?? packages/api-client/src/generated/new.ts\n',
    });
    assert.equal(failed, 'client');
    assert.deepEqual(calls.at(-1).args, ['status', '--porcelain', '--', 'packages/api-client']);
    assert.match(errors, /\?\? packages\/api-client\/src\/generated\/new\.ts/);
  });

  it("bundles only the base ref's contract, with this branch's Redocly config (main may have none yet)", () => {
    const { calls } = runCheck({ baseRef: 'origin/main' });
    const archive = calls.find(isCmd('git', 'archive'));
    assert.deepEqual(archive.args.slice(4), ['origin/main', 'docs/contracts']);
    const bundle = calls.find(isCmd('redocly'));
    assert.equal(bundle.args[1], '/tmp/vh-test/docs/contracts/http/openapi.yaml');
    assert.ok(bundle.args[3].endsWith('/redocly.yaml') && !bundle.args[3].startsWith('/tmp/vh-test'));
    assert.ok(bundle.args.at(-1).endsWith(BASE_BUNDLE));
  });

  it('compares the bundles with oasdiff, failing on errors, when it is installed', () => {
    const { calls } = runCheck();
    assert.deepEqual(calls.at(-1), { cmd: 'oasdiff', args: ['breaking', BASE_BUNDLE, BUNDLE, '--fail-on', 'ERR'] });
  });

  it('without oasdiff, says the comparison runs in CI and passes', () => {
    const { failed, calls, logs } = runCheck({ hasOasdiff: false });
    assert.equal(failed, null);
    assert.ok(!calls.some(isCmd('oasdiff')));
    assert.ok(logs.some((line) => /oasdiff is not installed here: .* runs in CI/.test(line)));
  });
});

describe('CONTRACTS_BASE_REF', () => {
  it('defaults to origin/develop and refuses a value git would read as an option', () => {
    assert.equal(baseRefFrom({}), 'origin/develop');
    assert.equal(baseRefFrom({ CONTRACTS_BASE_REF: 'origin/main' }), 'origin/main');
    assert.throws(() => baseRefFrom({ CONTRACTS_BASE_REF: '--output=/tmp/x' }), /not a git ref/);
  });
});

// In CI the script's breaking stage defers to the workflow, so the workflow step itself is pinned here. Text checks
// only, like deploy-tools-lock.test.mjs: no YAML package needed.
describe('ci.yml contracts job', () => {
  const ci = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
  /** A top-level job (two-space key) or a paths-filter list (twelve-space key), up to the next key at that depth. */
  const block = (key, indent) => {
    const start = ci.indexOf(`\n${indent}${key}:\n`);
    assert.notEqual(start, -1, `${key} is missing from ci.yml`);
    const rest = ci.slice(start + 1);
    const next = rest.slice(1).search(new RegExp(`\\n${indent}\\S`));
    return next === -1 ? rest : rest.slice(0, next + 1);
  };

  it('runs contracts:check, then the pinned oasdiff step on its bundles, failing on errors, sending nothing out', () => {
    const job = block('contracts', '  ');
    const check = job.indexOf('run: pnpm contracts:check');
    assert.match(
      job,
      /\n {10}CONTRACTS_BASE_REF: origin\/\$\{\{ github\.base_ref \|\| 'develop' \}\}\n/,
      'the base is the PR target branch, develop on pushes (D-214)',
    );
    const oasdiff = job.search(/uses: oasdiff\/oasdiff-action\/breaking@[0-9a-f]{40} # v\d+\.\d+\.\d+\n/);
    assert.ok(check !== -1 && oasdiff > check, 'the oasdiff step runs after contracts:check');
    const step = job.slice(oasdiff);
    for (const line of [
      `base: ${BASE_BUNDLE}`,
      `revision: ${BUNDLE}`,
      'fail-on: ERR',
      'review: false',
      "github-token: ''",
    ]) {
      assert.ok(step.includes(`\n          ${line}\n`), `oasdiff step: ${line}`);
    }
  });

  it('runs on changes to the contract, the API, the client and everything the check runs', () => {
    const filter = block('contracts', '            ');
    for (const path of [
      'docs/contracts/**',
      'apps/api/**',
      'packages/api-client/**',
      'scripts/contracts-check.mjs',
      'redocly.yaml',
      'scripts/redocly-plugin.mjs',
      'scripts/codegen/**',
      'package.json',
      'pnpm-lock.yaml',
      'tsconfig.base.json',
      '.nvmrc',
      '.github/workflows/ci.yml',
    ]) {
      assert.ok(filter.includes(`- '${path}'`), `contracts filter: ${path}`);
    }
  });
});
