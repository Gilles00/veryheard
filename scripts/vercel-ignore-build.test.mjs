// Tests for scripts/vercel-ignore-build.sh, each Vercel project's `ignoreCommand` (D-225). One throwaway git
// repository per case; the script runs from the project's root directory, as Vercel runs it, with the Vercel
// variables set. Exit 0 skips the build, anything else builds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'vercel-ignore-build.sh');
const PROJECTS = ['customer', 'workspace', 'console', 'api'];
const WEB = ['customer', 'workspace', 'console'];
// Every file holds this marker; the script must never print it (paths only, no contents).
const CONTENT = 'FILE-CONTENT-MARKER';

const FILES = [
  'apps/customer/app/page.tsx',
  'apps/workspace/app/page.tsx',
  'apps/console/app/page.tsx',
  'apps/api/veryheard/urls.py',
  'apps/mobile/pubspec.yaml',
  'packages/core/src/index.ts',
  'docs/README.md',
  'README.md',
  'package.json',
  'pnpm-lock.yaml',
  '.github/workflows/ci.yml',
  '.claude/agents/reviewer.md',
  '.codex/hooks.json',
  '.opencode/plugins/guard.js',
  '.agents/guard/rules.mjs',
  'opencode.jsonc',
  'supabase/migrations/0001_init.sql',
  'scripts/agent-status.mjs',
];

function git(root, ...args) {
  const r = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
}

function write(root, path) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), `${CONTENT} ${Math.random()}\n`);
}

function commit(root, message) {
  git(root, 'add', '-A');
  const id = ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false'];
  git(root, ...id, 'commit', '-q', '-m', message);
  return git(root, 'rev-parse', 'HEAD');
}

// A repository with every path in FILES; `change` edits it on a feature branch after the base commit. With
// `origin`, a bare repository stands in for GitHub (passed as VERYHEARD_REPO_URL, not as a remote: Vercel's clone has
// no `origin`) whose `develop` is the base commit, or the base plus
// `developChange` when given (develop moved on after the branch started). Returns the base SHA.
function repo(t, change, { origin = false, developChange } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'vercel-ignore-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  git(root, 'init', '-q', '-b', 'develop');
  for (const f of FILES) write(root, f);
  const base = commit(root, 'base');
  let bare;
  if (origin) {
    bare = mkdtempSync(join(tmpdir(), 'vercel-ignore-origin-'));
    t.after(() => rmSync(bare, { recursive: true, force: true }));
    git(bare, 'init', '-q', '--bare');
    if (developChange) {
      developChange(root);
      commit(root, 'develop moves on');
    }
    git(root, 'push', '-q', bare, 'HEAD:develop');
    git(root, 'reset', '-q', '--hard', base);
  }
  git(root, 'checkout', '-q', '-b', 'feat/m0-something');
  if (change) {
    change(root);
    commit(root, 'change');
  }
  return { root, base, url: origin ? bare : undefined };
}

function run({ root, base, url }, project, env = {}) {
  const cwd = PROJECTS.includes(project) ? join(root, 'apps', project) : root;
  mkdirSync(cwd, { recursive: true });
  const r = spawnSync('sh', [SCRIPT, project], {
    cwd,
    encoding: 'utf8',
    env: {
      PATH: process.env.PATH,
      HOME: root,
      VERCEL_GIT_COMMIT_REF: 'feat/m0-something',
      VERCEL_GIT_PREVIOUS_SHA: base,
      // Never the network in tests: a local repository, or a path that does not exist.
      VERYHEARD_REPO_URL: url ?? join(root, 'no-such-repository.git'),
      ...env,
    },
  });
  const output = `${r.stdout}${r.stderr}`;
  assert.ok(!output.includes(CONTENT), `printed file contents: ${output}`);
  assert.ok(output.trim().length > 0, 'says why it built or skipped');
  return { built: r.status !== 0, output };
}

function expectBuilds(ctx, expected) {
  for (const project of PROJECTS) {
    const { built, output } = run(ctx, project);
    assert.equal(built, expected.includes(project), `${project}: ${output}`);
  }
}

const touching =
  (...paths) =>
  (root) =>
    paths.forEach((p) => write(root, p));

for (const [name, paths] of [
  ['docs only', ['docs/README.md', 'README.md', 'docs/new-page.md']],
  ['agent guardrails', ['.claude/agents/reviewer.md', '.codex/hooks.json', '.opencode/plugins/guard.js']],
  ['guard and opencode config', ['.agents/guard/rules.mjs', 'opencode.jsonc']],
  ['supabase', ['supabase/migrations/0001_init.sql', 'supabase/migrations/0002_next.sql']],
  ['workflows', ['.github/workflows/ci.yml']],
  ['scripts and the mobile app', ['scripts/agent-status.mjs', 'apps/mobile/pubspec.yaml']],
]) {
  test(`a ${name} change skips all four projects`, (t) => {
    expectBuilds(repo(t, touching(...paths)), []);
  });
}

test('a deleted docs file skips all four projects', (t) => {
  expectBuilds(
    repo(t, (root) => rmSync(join(root, 'docs/README.md'))),
    [],
  );
});

test('a packages/ change builds the three web apps and skips the API', (t) => {
  expectBuilds(repo(t, touching('packages/core/src/index.ts')), WEB);
});

test('a change in one web app builds only that app', (t) => {
  expectBuilds(repo(t, touching('apps/workspace/app/page.tsx')), ['workspace']);
});

test('a change in apps/api builds only the API', (t) => {
  expectBuilds(repo(t, touching('apps/api/veryheard/urls.py')), ['api']);
});

for (const path of ['pnpm-lock.yaml', 'package.json', 'new-root-file.json']) {
  test(`a change to ${path} builds the three web apps`, (t) => {
    expectBuilds(repo(t, touching(path)), WEB);
  });
}

test('a file moved from docs/ into packages/ builds the web apps (both paths count)', (t) => {
  expectBuilds(
    repo(t, (root) => {
      mkdirSync(join(root, 'packages/core/src/moved'), { recursive: true });
      renameSync(join(root, 'docs/README.md'), join(root, 'packages/core/src/moved/README.md'));
    }),
    WEB,
  );
});

test('a docs change and a web change together build that web app', (t) => {
  expectBuilds(repo(t, touching('docs/README.md', 'apps/console/app/page.tsx')), ['console']);
});

for (const branch of ['develop', 'main']) {
  test(`${branch} skips every project (the workflows deploy it)`, (t) => {
    const ctx = repo(t, touching('packages/core/src/index.ts', 'apps/api/veryheard/urls.py'));
    for (const project of PROJECTS) {
      assert.equal(run(ctx, project, { VERCEL_GIT_COMMIT_REF: branch }).built, false, project);
    }
  });
}

// No previous SHA: a branch's first deployment, and every deployment of a project whose system variables are not
// exposed (the web apps, D-216). The script then compares the branch with develop's tip (D-229).
const NO_PREVIOUS = { VERCEL_GIT_PREVIOUS_SHA: '' };

function expectBuildsWithoutPrevious(ctx, expected) {
  for (const project of PROJECTS) {
    const { built, output } = run(ctx, project, NO_PREVIOUS);
    assert.equal(built, expected.includes(project), `${project}: ${output}`);
  }
}

test('no previous SHA and develop cannot be fetched: builds', (t) => {
  expectBuildsWithoutPrevious(repo(t, touching('docs/README.md')), PROJECTS);
});

test('no previous SHA: a branch that changed only docs, compared with develop, skips all four', (t) => {
  expectBuildsWithoutPrevious(repo(t, touching('docs/README.md', '.github/workflows/ci.yml'), { origin: true }), []);
});

test('no previous SHA: a branch that changed packages/, compared with develop, builds the web apps', (t) => {
  expectBuildsWithoutPrevious(repo(t, touching('packages/core/src/index.ts'), { origin: true }), WEB);
});

test('no previous SHA: a branch identical to develop builds (nothing to compare)', (t) => {
  expectBuildsWithoutPrevious(repo(t, undefined, { origin: true }), PROJECTS);
});

test('no previous SHA: develop moved on in packages/ after the branch started, so the web apps build', (t) => {
  const developChange = touching('packages/core/src/index.ts');
  expectBuildsWithoutPrevious(repo(t, touching('docs/README.md'), { origin: true, developChange }), WEB);
});

test('no change since the previous deployment (a redeploy of the same commit) builds', (t) => {
  expectBuilds(repo(t), PROJECTS);
});

test('a previous SHA missing from the shallow clone builds', (t) => {
  const ctx = repo(t, touching('docs/README.md'));
  const missing = 'a'.repeat(40);
  for (const project of PROJECTS) {
    assert.equal(run(ctx, project, { VERCEL_GIT_PREVIOUS_SHA: missing }).built, true, project);
  }
});

test('a previous SHA that is not a commit hash builds', (t) => {
  const ctx = repo(t, touching('docs/README.md'));
  assert.equal(run(ctx, 'customer', { VERCEL_GIT_PREVIOUS_SHA: '--output=/tmp/x' }).built, true);
});

test('an unknown or missing project name builds and says so', (t) => {
  const ctx = repo(t, touching('docs/README.md'));
  for (const project of ['mobile', '']) {
    const { built, output } = run(ctx, project);
    assert.equal(built, true, project);
    assert.match(output, /project/i);
  }
});

test('outside a git repository it builds', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'vercel-ignore-nogit-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  assert.equal(run({ root, base: 'b'.repeat(40) }, 'customer').built, true);
});

test("each project's vercel.json runs this script for itself and leaves develop and main to the workflows", () => {
  const repoRoot = join(dirname(SCRIPT), '..');
  for (const project of PROJECTS) {
    const config = JSON.parse(readFileSync(join(repoRoot, 'apps', project, 'vercel.json'), 'utf8'));
    assert.equal(config.ignoreCommand, `sh ../../scripts/vercel-ignore-build.sh ${project}`, project);
    assert.deepEqual(config.git?.deploymentEnabled, { main: false, develop: false }, project);
  }
});
