// Proves the lint boundary of docs/architecture/repository-layout.md: the customer app cannot import workspace or
// console modules, statically, through `export … from`, with `import()` or with `require()`. Runs the repository's
// real ESLint config on sample files (`node --test`, no extra packages).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { ESLint } from 'eslint';

const eslint = new ESLint({ cwd: fileURLToPath(new URL('..', import.meta.url)) });
const boundaryRules = new Set(['no-restricted-imports', 'no-restricted-syntax']);

async function boundaryErrors(filePath, code) {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.filter((message) => boundaryRules.has(message.ruleId ?? ''));
}

const forms = {
  import: (target) => `import x from '${target}';\nexport { x };\n`,
  'export from': (target) => `export * from '${target}';\n`,
  'import()': (target) => `export const x = await import('${target}');\n`,
  'require()': (target) => `export const x = require('${target}');\n`,
};
const forbidden = [
  '../workspace/app/page.mjs',
  '../../../apps/console/lib/x.mjs',
  '@veryheard/workspace/inbox',
  '@veryheard/core/messages/en/workspace.json',
  '@veryheard/core/messages/fr/console.json',
  '../../../packages/core/messages/en/workspace.json',
];

for (const [form, write] of Object.entries(forms)) {
  for (const target of forbidden) {
    test(`customer app cannot ${form} ${target}`, async () => {
      const errors = await boundaryErrors('apps/customer/app/sample.mjs', write(target));
      assert.ok(errors.length > 0, 'expected a boundary error');
    });
  }

  test(`customer app may ${form} shared packages and its own catalogue`, async () => {
    for (const target of ['@veryheard/core/format', '@veryheard/core/messages/en/customer.json']) {
      assert.deepEqual(await boundaryErrors('apps/customer/app/sample.mjs', write(target)), []);
    }
  });
}

test('the workspace app is not bound by the customer rule', async () => {
  const code = `${forms.import('../../console/lib/x.mjs')}export const y = await import('../../console/lib/y.mjs');\n`;
  assert.deepEqual(await boundaryErrors('apps/workspace/app/sample.mjs', code), []);
});
