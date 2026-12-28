// Pins the deploy paths of ci.yml and deploy.yml (M0.10). Text checks only, like contracts-check.test.mjs: no YAML
// package needed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const read = (name) => readFileSync(new URL(`../.github/workflows/${name}`, import.meta.url), 'utf8');

/** A top-level job (two-space key) of a workflow, up to the next two-space key. */
const job = (workflow, key) => {
  const start = workflow.indexOf(`\n  ${key}:\n`);
  assert.notEqual(start, -1, `job ${key} is missing`);
  const rest = workflow.slice(start + 1);
  const next = rest.slice(1).search(/\n {2}\S/);
  return next === -1 ? rest : rest.slice(0, next + 1);
};

/** The job's own `if:` (four-space key), without the `${{ }}` wrapper. */
const condition = (block) => {
  const line = block.match(/\n {4}if: (.+)\n/);
  assert.ok(line, 'the job has an if:');
  return line[1].replace(/^\$\{\{ (.*) \}\}$/, '$1');
};

describe('ci.yml deploy jobs', () => {
  const ci = read('ci.yml');

  // Without `!cancelled()` the implicit success() is false when any job ci-ok needs was skipped, so the deploys never
  // ran (the last five pushes to develop before M0.10).
  for (const [key, branch, environment] of [
    ['deploy-staging', 'develop', 'staging'],
    ['deploy-production', 'main', 'production'],
  ]) {
    it(`${key} runs after a successful ci-ok on a push to ${branch}, even when ci-ok's needs were skipped`, () => {
      const block = job(ci, key);
      assert.match(block, /\n {4}needs: ci-ok\n/);
      // `$/` is GitHub's recommended same-repository form: deploy.yml from the caller's own commit.
      assert.match(block, /\n {4}uses: \$\/\.github\/workflows\/deploy\.yml\n/);
      assert.doesNotMatch(block, /\n {4}secrets: inherit\n/);
      const terms = condition(block).split(' && ');
      assert.deepEqual(terms, [
        '!cancelled()',
        "needs.ci-ok.result == 'success'",
        "github.event_name == 'push'",
        `github.ref == 'refs/heads/${branch}'`,
      ]);
      assert.match(block, new RegExp(`\\n {6}environment: ${environment}\\n`));
    });
  }

  it('release-tag runs only after deploy-production succeeded and its smoke test passed, on a push to main', () => {
    const block = job(ci, 'release-tag');
    assert.match(block, /\n {4}needs: deploy-production\n/);
    assert.deepEqual(condition(block).split(' && '), [
      '!cancelled()',
      "needs.deploy-production.result == 'success'",
      "needs.deploy-production.outputs.smoke_passed == 'true'",
      "github.event_name == 'push'",
      "github.ref == 'refs/heads/main'",
    ]);
  });

  it('ci-ok still fails on any failed or cancelled job it needs', () => {
    const block = job(ci, 'ci-ok');
    assert.match(block, /\n {4}if: always\(\)\n/);
    assert.match(block, /all\(\.value\.result == "success" or \.value\.result == "skipped"\)/);
  });
});

describe('deploy.yml', () => {
  const deploy = read('deploy.yml');

  it('workflow_dispatch takes an optional ref, empty by default (rollback.md, lever 4)', () => {
    const dispatch = deploy.slice(deploy.indexOf('\n  workflow_dispatch:\n'), deploy.indexOf('\npermissions:'));
    const ref = dispatch.slice(dispatch.indexOf('\n      ref:\n'));
    assert.notEqual(dispatch.indexOf('\n      ref:\n'), -1, 'workflow_dispatch has a ref input');
    for (const line of ['type: string', 'required: false', "default: ''"]) {
      assert.match(ref, new RegExp(`\\n {8}${line}\\n`), line);
    }
  });

  it('every checkout uses the ref input, which never reaches a shell', () => {
    const checkouts = [...deploy.matchAll(/uses: actions\/checkout@[0-9a-f]{40} # v[\d.]+\n((?: {8,}.+\n)*)/g)];
    assert.ok(checkouts.length >= 2, 'database and vercel check out the repository');
    for (const [, withBlock] of checkouts) {
      assert.match(withBlock, /\n? {10}ref: \$\{\{ inputs\.ref \}\}\n/);
      assert.match(withBlock, / {10}persist-credentials: false\n/);
    }
    for (const run of deploy.matchAll(/\n( +)run: \|\n((?:\1 {2}.*\n|\n)*)/g)) {
      assert.doesNotMatch(run[2], /inputs\.ref/, 'ref is passed to a script through env only');
    }
  });

  it('only the web builds get the Sentry upload token, and the release is the commit checked out (M0.9a)', () => {
    const vercel = job(deploy, 'vercel');
    assert.match(
      vercel,
      /\n {10}SENTRY_AUTH_TOKEN: \$\{\{ matrix\.app != 'api' && secrets\.SENTRY_AUTH_TOKEN \|\| '' \}\}\n/,
    );
    assert.match(vercel, /SENTRY_RELEASE="\$\(git rev-parse HEAD\)"/);
    assert.equal(deploy.match(/secrets\.SENTRY_AUTH_TOKEN/g)?.length, 1, 'no other job or step gets the token');
  });

  it('a run with a ref skips the migrations, which an older tag cannot push, and still deploys functions', () => {
    const database = job(deploy, 'database');
    const apply = database.match(/- name: Apply migrations\n {8}if: (.+)\n/);
    assert.ok(apply, 'the Apply migrations step exists');
    assert.equal(apply[1], "steps.check.outputs.ready == 'true' && inputs.ref == ''");
    assert.match(
      database,
      /- name: Deploy edge functions\n {8}if: steps\.check\.outputs\.ready == 'true' && hashFiles/,
    );
    assert.match(database, /if: steps\.check\.outputs\.ready == 'true' && inputs\.ref != ''\n/);
  });

  // Supabase CLI 3.x: `db push` targets the local database unless given --remote (the first staging deploy failed with
  // "--password only applies to a linked project"), a hosted change needs --yes, `link` ignores --password, and
  // --project-ref is deprecated. Each command names the environment's project itself, so nothing depends on a link.
  // Given a bare ref, db push dials the IPv6-only direct host, which runners cannot reach (the second staging deploy:
  // "IPv6 is not supported on your current network"), so it gets the shared pooler's IPv4 session URL instead.
  // Deploying functions and setting secrets are hosted changes too: without --yes the CLI stops with "Confirmation
  // required" (the deploy after #57). Functions bundle on Supabase's side (--use-api), the path first run on dev.
  it('every Supabase command names the project with --remote, and each hosted change answers yes', () => {
    const database = job(deploy, 'database');
    assert.match(
      database,
      /supabase db push --remote="postgresql:\/\/postgres\.\$PROJECT_REF:\$password@\$host:5432\/postgres\?sslmode=require" --yes\n/,
    );
    assert.match(database, /supabase functions deploy "\$name" --remote="\$PROJECT_REF" --use-api --yes\n/);
    assert.match(database, /supabase secrets set --remote="\$PROJECT_REF" --yes "\$\{args\[@\]\}"\n/);
    assert.doesNotMatch(deploy, /--project-ref|supabase link/);
  });

  it('the push reaches the pooler host the Management API names, with the password encoded and masked', () => {
    const database = job(deploy, 'database');
    assert.match(database, /https:\/\/api\.supabase\.com\/v1\/projects\/\$PROJECT_REF\/config\/database\/pooler/);
    assert.match(database, /select\(\.database_type == "PRIMARY"\)/);
    assert.ok(
      database.includes('if [[ ! "$host" =~ ^[a-z0-9-]+\\.pooler\\.supabase\\.com$ ]]; then'),
      'a host that is not the shared pooler stops the step before the password is used',
    );
    assert.match(
      database,
      /password="\$\(jq -rn --arg p "\$DB_PASSWORD" '\$p \| @uri'\)"\n\s+echo "::add-mask::\$password"\n/,
    );
  });

  it('the Vercel apps and the smoke test deploy production only; staging is the database (D-230)', () => {
    assert.equal(
      condition(job(deploy, 'vercel')),
      "needs.database.outputs.ready == 'true' && inputs.environment == 'production'",
    );
    assert.match(job(deploy, 'smoke'), /\n {4}needs: vercel\n/);
    assert.doesNotMatch(deploy, /--target=staging|--environment=staging/);
    assert.match(job(deploy, 'database'), /D-230/, 'a staging run says why the apps were not deployed');
  });
});
