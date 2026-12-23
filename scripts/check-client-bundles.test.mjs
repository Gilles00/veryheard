// `pnpm check:bundles` (M0.6d): each kind of secret is found, a clean build passes, and no finding repeats the secret.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { scan } from './check-client-bundles.mjs';

function build(files) {
  const dir = mkdtempSync(join(tmpdir(), 'bundles-'));
  mkdirSync(join(dir, 'chunks'));
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
  return dir;
}

const segment = 'A'.repeat(12);

test('a clean build passes, including the publishable key and NEXT_PUBLIC_ names', () => {
  const dir = build({ 'chunks/app.js': 'const k="sb_publishable_abc";const u=process.env.NEXT_PUBLIC_SUPABASE_URL;' });
  assert.deepEqual(scan(dir, {}), []);
});

for (const [kind, text] of [
  ['a Supabase secret key', 'x="sb_secret_abc123"'],
  ['the service_role key or claim', '{"role":"service_role"}'],
  ['a JWT', `t="eyJ${segment}.eyJ${segment}.${segment}"`],
  // Built at run time, so secret scanners see no secret-shaped literal in a fake value.
  ['a Stripe secret key', `k="${['sk', 'live', 'abcdefghijkl'].join('_')}"`],
  ['a private key', '-----BEGIN PRIVATE KEY-----'],
  ['the name SUPABASE_SECRET_KEY', 'process.env.SUPABASE_SECRET_KEY'],
  ['the name API_BASE_URL', 'e.API_BASE_URL'],
]) {
  test(`finds ${kind}`, () => {
    const findings = scan(build({ 'chunks/app.js': text }), {});
    assert.ok(
      findings.some((finding) => finding.kind === kind),
      JSON.stringify(findings),
    );
  });
}

test('finds the value of a server-only variable that is set, in any file, and never repeats it', () => {
  const secret = 'internal-pepper-value-123';
  const findings = scan(build({ 'chunks/app.css': `.x{content:"${secret}"}` }), { OTP_PEPPER: secret });
  assert.deepEqual(
    findings.map((finding) => finding.kind),
    ['the value of OTP_PEPPER'],
  );
  assert.ok(!JSON.stringify(findings).includes(secret));
});

test('ignores short or empty values, which would match by chance', () => {
  assert.deepEqual(scan(build({ 'chunks/app.js': 'abc' }), { OTP_PEPPER: 'abc', CRON_SECRET: '' }), []);
});

// Prerendered pages (`.next/server/app`): a server value passed as a prop lands in their HTML or RSC payload.
const prerendered = { names: false, only: /\.(?:html|rsc|body)$/ };

test('finds a secret or a server-only value in a prerendered page or RSC payload', () => {
  const secret = 'internal-pepper-value-123';
  const dir = build({ 'page.rsc': `1:["$","p",null,{"k":"${secret}"}]`, 'page.html': '{"role":"service_role"}' });
  const kinds = scan(dir, { OTP_PEPPER: secret }, prerendered).map((finding) => finding.kind);
  assert.deepEqual(kinds.sort(), ['the service_role key or claim', 'the value of OTP_PEPPER']);
});

test('in prerendered output, skips server code and allows variable names', () => {
  const secretKey = ['sb', 'secret', 'abc123'].join('_');
  const dir = build({ 'page.js': `x="${secretKey}"`, 'page.html': 'API_BASE_URL is server-only' });
  assert.deepEqual(scan(dir, {}, prerendered), []);
});
