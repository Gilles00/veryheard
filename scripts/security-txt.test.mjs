// `/.well-known/security.txt` (RFC 9116; work item M0.9c). The web apps serve the text in
// `packages/core/src/security/security-txt.ts`, the API the one in `apps/api/veryheard/core/security_txt.py`: both
// must say the same. This test also reads the clock on purpose: it fails from 30 days before `Expires`, so the file is
// renewed before scanners and researchers see it as stale (docs/delivery/runbooks/observability.md › Renewals).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (path) => readFileSync(`${root}${path}`, 'utf8');

/** The field lines of the Python constant `SECURITY_TXT = """\ … """`. */
function pythonLines() {
  const match = /^SECURITY_TXT = """\\\n([\s\S]*?)"""$/m.exec(read('apps/api/veryheard/core/security_txt.py'));
  assert.ok(match, 'SECURITY_TXT not found in security_txt.py');
  return match[1].split('\n').filter(Boolean);
}

/** The field lines of the TypeScript array `SECURITY_TXT = [ … ].join('\n')`, with `Expires` filled in. */
function typescriptLines() {
  const source = read('packages/core/src/security/security-txt.ts');
  const expires = /^export const SECURITY_TXT_EXPIRES = '([^']+)';$/m.exec(source)?.[1];
  const array = /^export const SECURITY_TXT = \[\n([\s\S]*?)\n\]\.join\('\\n'\);$/m.exec(source)?.[1];
  assert.ok(expires && array, 'SECURITY_TXT or SECURITY_TXT_EXPIRES not found in security-txt.ts');
  return array
    .split('\n')
    .map((line) => line.trim().replace(/,$/, ''))
    .map((line) => line.slice(1, -1).replace('${SECURITY_TXT_EXPIRES}', expires))
    .filter(Boolean);
}

test('the web apps and the API serve the same security.txt', () => {
  const lines = typescriptLines();
  assert.ok(lines.length >= 4, lines.join('\n'));
  assert.deepEqual(pythonLines(), lines);
});

test('security.txt is renewed before it comes within 30 days of Expires', () => {
  const expires = pythonLines()
    .find((line) => line.startsWith('Expires: '))
    ?.slice('Expires: '.length);
  assert.ok(expires && !Number.isNaN(Date.parse(expires)), `bad Expires: ${expires}`);
  const daysLeft = (Date.parse(expires) - Date.now()) / 86_400_000;
  assert.ok(
    daysLeft > 30,
    `security.txt expires on ${expires}: renew it now (docs/delivery/runbooks/observability.md › Renewals)`,
  );
  assert.ok(daysLeft <= 366, `Expires ${expires} is more than a year away (RFC 9116 § 2.5.5)`);
});
