// Proves the lint boundary of docs/architecture/repository-layout.md: the customer app cannot import workspace or
// console modules. Runs the repository's real ESLint config on sample files (`node --test`, no extra packages).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ESLint } from 'eslint';

const eslint = new ESLint({ cwd: new URL('..', import.meta.url).pathname });

async function restrictedImports(filePath, code) {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.filter((message) => message.ruleId === 'no-restricted-imports');
}

for (const target of ['../workspace/app/page.mjs', '../../apps/console/lib/x.mjs', '@veryheard/workspace/inbox']) {
  test(`customer app cannot import ${target}`, async () => {
    const messages = await restrictedImports(
      'apps/customer/app/sample.mjs',
      `import x from '${target}';\nexport { x };\n`,
    );
    assert.ok(messages.length > 0, 'expected a no-restricted-imports error');
  });
}

test('customer app may import shared packages', async () => {
  const messages = await restrictedImports(
    'apps/customer/app/sample.mjs',
    "import x from '@veryheard/core/format';\nexport { x };\n",
  );
  assert.equal(messages.length, 0);
});

test('the workspace app is not bound by the customer rule', async () => {
  const messages = await restrictedImports(
    'apps/workspace/app/sample.mjs',
    "import x from '../../console/lib/x.mjs';\nexport { x };\n",
  );
  assert.equal(messages.length, 0);
});
