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
