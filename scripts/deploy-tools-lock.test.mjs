// The Vercel CLI in .github/deploy-tools must have its Linux x64 native binary locked at the CLI's own version, with
// an integrity hash. pnpm drops an optional dependency that fails the trust policy without an error, and the CLI
// then downloads the binary at run time, outside the lockfile (M0.1). Text checks only: no YAML package needed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const lock = readFileSync(new URL('../.github/deploy-tools/pnpm-lock.yaml', import.meta.url), 'utf8');
// pnpm 12 writes pnpm's own entry as a first YAML document; the project's dependencies are in the last one.
const project = lock.split(/^---$/m).at(-1) ?? '';
const [packagesPart = '', snapshotsPart = ''] = project.split(/^snapshots:$/m);

function block(text, key) {
  const start = text.indexOf(`\n  ${key}:\n`);
  if (start === -1) return undefined;
  const rest = text.slice(start + 1);
  const next = rest.slice(1).search(/\n {2}\S/);
  return next === -1 ? rest : rest.slice(0, next + 1);
}

const version = /\n {2}vercel@(\d+\.\d+\.\d+):\n/.exec(packagesPart)?.[1];

test('the Vercel CLI is locked at an exact version', () => {
  assert.ok(version, 'vercel is missing from .github/deploy-tools/pnpm-lock.yaml');
});

test('the CLI snapshot depends on the Linux x64 binary at the same version', () => {
  const snapshot = block(snapshotsPart, `vercel@${String(version)}`);
  assert.ok(snapshot, 'no snapshot for the Vercel CLI');
  assert.match(snapshot, new RegExp(String.raw`'@vercel/vc-native-linux-x64': ${String(version)}\n`));
});

test('the Linux x64 binary is locked with an integrity hash', () => {
  const entry = block(packagesPart, `'@vercel/vc-native-linux-x64@${String(version)}'`);
  assert.ok(entry, '@vercel/vc-native-linux-x64 is missing: check the trust-policy exception in .github/deploy-tools');
  assert.match(entry, /integrity: sha512-/);
});
