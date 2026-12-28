import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import {
  allowedLicences,
  isAllowed,
  licenceExceptions,
  pypiName,
  pythonLicence,
  refused,
  refusedPython,
} from './check-licences.mjs';

const workflow = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
const allowed = allowedLicences(workflow);
const exceptions = licenceExceptions(workflow);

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

test('MIT-0 is allowed and LGPL is not (D-203)', () => {
  assert.ok(allowed.has('MIT-0'));
  assert.equal(isAllowed('LGPL-3.0-only', allowed), false);
});

test('the named exceptions are exactly psycopg (D-203), the two fonts and caniuse-lite (D-218), and sentry (D-234)', () => {
  assert.deepEqual([...exceptions].sort(), [
    'pkg:npm/@fontsource-variable/bricolage-grotesque',
    'pkg:npm/@fontsource-variable/work-sans',
    'pkg:npm/caniuse-lite',
    'pkg:npm/sentry',
    'pkg:pypi/psycopg',
    'pkg:pypi/psycopg-binary',
    'pkg:pypi/psycopg-pool',
  ]);
  assert.equal(pypiName('Psycopg_Binary'), 'psycopg-binary');
});

test('an exception is by name: another LGPL package still fails', () => {
  const packages = [
    { name: 'psycopg', version: '3.3.9', expression: 'LGPL-3.0-only' },
    { name: 'psycopg-pool', version: '3.3.3', expression: 'LGPL-3.0-only' },
    { name: 'psycopg-not-really', version: '1.0', expression: 'LGPL-3.0-only' },
  ];
  assert.deepEqual(refusedPython(packages, allowed, exceptions), ['psycopg-not-really@1.0 (LGPL-3.0-only)']);
  const npm = { 'LGPL-3.0-only': [{ name: 'psycopg', versions: ['1.0.0'] }] };
  assert.deepEqual(refused(npm, allowed, exceptions), ['psycopg@1.0.0 (LGPL-3.0-only)']);
});

test('Python licences: expression first, then classifiers, then the free-text field', () => {
  assert.equal(
    pythonLicence({ expression: 'Apache-2.0 OR BSD-3-Clause', license: 'GPL' }),
    'Apache-2.0 OR BSD-3-Clause',
  );
  assert.equal(
    pythonLicence({ license: 'GPL', classifiers: ['License :: OSI Approved :: MIT License', 'Topic :: Web'] }),
    'MIT',
  );
  assert.equal(pythonLicence({ license: 'BSD 3-Clause OR Apache-2.0' }), 'BSD-3-Clause OR Apache-2.0');
  assert.equal(isAllowed(pythonLicence({ license: 'BSD 3-Clause OR Apache-2.0' }), allowed), true);
  assert.equal(
    isAllowed(pythonLicence({ classifiers: ['License :: OSI Approved :: BSD License'] }), allowed),
    true,
    'the ambiguous BSD classifier passes because both BSD licences are allowed',
  );
});

test('Python packages with unknown, custom or missing licences are refused', () => {
  const packages = [
    { name: 'no-licence', version: '1' },
    { name: 'custom', version: '1', license: 'Copyright Example Corp, all rights reserved' },
    {
      name: 'gpl-classifier',
      version: '1',
      classifiers: ['License :: OSI Approved :: GNU General Public License v3 (GPLv3)'],
    },
    { name: 'fine', version: '1', classifiers: ['License :: OSI Approved :: Apache Software License'] },
  ];
  assert.deepEqual(
    refusedPython(packages, allowed).map((line) => line.split('@')[0]),
    ['no-licence', 'custom', 'gpl-classifier'],
  );
});
