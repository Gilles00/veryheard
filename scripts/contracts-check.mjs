// `pnpm contracts:check` (M0.5c; api-boundary.md §6): the HTTP contract lints, the committed client matches it,
// Django's schema matches it, and nothing in it breaks a released client (D-060, D-115). The stages run in order and
// the first failure stops the check, naming the command that fixes it.
//
// The breaking-change stage bundles the contract at CONTRACTS_BASE_REF (default origin/develop) into
// build/openapi-base.json. With `oasdiff` on PATH it compares the two bundles here; without it (Gordon's Mac) it says
// the comparison runs in CI, where the contracts job's oasdiff-action step reads both bundles (like pgTAP, D-195).
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const BUNDLE = 'build/openapi.json';
export const BASE_BUNDLE = 'build/openapi-base.json';
/**
 * Only the base ref's contract is taken; it is bundled with this branch's redocly.yaml, so a base without one (main
 * before the first release that brings it) still bundles. Bundling applies no lint rules, so the result is the same.
 */
export const BASE_PATHS = ['docs/contracts'];
export const BASE_ROOT = 'docs/contracts/http/openapi.yaml';
const REDOCLY = join(ROOT, 'node_modules', '.bin', 'redocly');

/**
 * The stages, each a list of steps. A step is a command (`cmd`, `args`, optional `cwd`, `capture` to read its
 * output, `ok` to judge the result; by default exit 0 passes) or `skip`, a message printed instead of a command.
 */
export function stages({ baseRef, hasOasdiff, tmp }) {
  return [
    {
      name: 'lint',
      steps: [{ cmd: 'pnpm', args: ['--silent', 'contracts:lint'] }],
      fix: 'Fix the errors above in docs/contracts/http, then run `pnpm contracts:lint`.',
    },
    {
      name: 'client',
      steps: [
        { cmd: 'pnpm', args: ['--silent', 'codegen'] },
        {
          cmd: 'git',
          args: ['status', '--porcelain', '--', 'packages/api-client'],
          capture: true,
          ok: (result) => result.status === 0 && result.stdout.trim() === '',
        },
      ],
      fix: 'packages/api-client is stale: run `pnpm codegen` and commit what it writes.',
    },
    {
      name: 'drift',
      steps: [{ cmd: 'uv', args: ['run', '--locked', 'pytest', '-q', 'tests/test_schema_drift.py'], cwd: 'apps/api' }],
      fix:
        'Django and docs/contracts/http disagree: change the contract first (D-115), then the view; ' +
        'run `cd apps/api && uv run pytest tests/test_schema_drift.py`.',
    },
    {
      name: 'base bundle',
      steps: [
        { cmd: 'git', args: ['archive', '--format=tar', '-o', join(tmp, 'base.tar'), baseRef, ...BASE_PATHS] },
        { cmd: 'tar', args: ['-xf', join(tmp, 'base.tar'), '-C', tmp] },
        {
          cmd: REDOCLY,
          args: [
            'bundle',
            join(tmp, BASE_ROOT),
            '--config',
            join(ROOT, 'redocly.yaml'),
            '--output',
            join(ROOT, BASE_BUNDLE),
          ],
        },
      ],
      fix:
        `The contract at ${baseRef} could not be bundled: check that the ref exists locally ` +
        `(\`git fetch origin <branch>\`) and has ${BASE_ROOT}, or set CONTRACTS_BASE_REF.`,
    },
    {
      name: 'breaking',
      steps: [
        hasOasdiff
          ? { cmd: 'oasdiff', args: ['breaking', BASE_BUNDLE, BUNDLE, '--fail-on', 'ERR'] }
          : {
              skip:
                'oasdiff is not installed here: the breaking-change check runs in CI ' +
                `(contracts job, oasdiff-action on ${BASE_BUNDLE} and ${BUNDLE}).`,
            },
      ],
      fix:
        'A change above breaks released /v1 clients: make it additive, or move it to /v2 with a deprecation window ' +
        '(D-060).',
    },
  ];
}

/** The base ref from the environment; a leading `-` would read as an option to git. */
export function baseRefFrom(env) {
  const ref = env.CONTRACTS_BASE_REF || 'origin/develop';
  if (ref.startsWith('-')) throw new Error(`CONTRACTS_BASE_REF is not a git ref: ${ref}`);
  return ref;
}

/** Runs a command from the repository root (or `cwd` below it); output streams unless captured. */
export function spawnRunner({ cmd, args, cwd, capture }) {
  const result = spawnSync(cmd, args, {
    cwd: cwd?.startsWith('/') ? cwd : join(ROOT, cwd ?? ''),
    stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
    encoding: 'utf8',
  });
  return { status: result.status, stdout: result.stdout ?? '', error: result.error };
}

/** Runs the stages in order; returns the failed stage's name, or null when all pass. */
export function check(list, { run = spawnRunner, log = console.log, error = console.error } = {}) {
  for (const stage of list) {
    log(`contracts:check › ${stage.name}`);
    for (const step of stage.steps) {
      if (step.skip) {
        log(`  ${step.skip}`);
        continue;
      }
      const result = run(step);
      const ok = step.ok ? step.ok(result) : result.status === 0;
      if (!ok) {
        if (step.capture && result.stdout) error(result.stdout.trimEnd());
        if (result.error) error(`  ${step.cmd}: ${result.error.message}`);
        error(`contracts:check failed at ${stage.name}. ${stage.fix}`);
        return stage.name;
      }
    }
  }
  log('contracts:check passed');
  return null;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const baseRef = baseRefFrom(process.env);
  const hasOasdiff = spawnSync('oasdiff', ['--version'], { stdio: 'ignore' }).status === 0;
  mkdirSync(join(ROOT, 'build'), { recursive: true });
  const tmp = mkdtempSync(join(tmpdir(), 'vh-contracts-base-'));
  try {
    process.exitCode = check(stages({ baseRef, hasOasdiff, tmp })) ? 1 : 0;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
