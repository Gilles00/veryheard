import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { allowedLicences, isAllowed, refused } from './check-licences.mjs';

const allowed = allowedLicences(readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8'));

test('the allow-list comes from the dependency-review step in ci.yml', () => {
  assert.ok(allowed.has('MIT'));
  assert.ok(allowed.has('Apache-2.0'));
  assert.ok(!allowed.has('GPL-3.0-only'));
});

test('SPDX expressions: OR needs one allowed side, AND needs both', () => {
  assert.equal(isAllowed('MIT', allowed), true);
  assert.equal(isAllowed('(MIT OR GPL-3.0-only)', allowed), true);
  assert.equal(isAllowed('MIT AND GPL-3.0-only', allowed), false);
  assert.equal(isAllowed('(MIT AND (Apache-2.0 OR GPL-2.0-only))', allowed), true);
});

test('unknown, custom, empty or malformed licences are refused', () => {
  for (const licence of ['Unknown', 'SEE LICENSE IN LICENSE.md', '', 'MIT OR', '(MIT', 'GPL-3.0-only']) {
    assert.equal(isAllowed(licence, allowed), false, licence);
  }
});

test('refused lists each package outside the allow-list', () => {
  const listing = {
    MIT: [{ name: 'fine', versions: ['1.0.0'] }],
    'GPL-3.0-only': [{ name: 'copyleft', versions: ['2.0.0', '2.1.0'] }],
  };
  assert.deepEqual(refused(listing, allowed), ['copyleft@2.0.0, 2.1.0 (GPL-3.0-only)']);
});
