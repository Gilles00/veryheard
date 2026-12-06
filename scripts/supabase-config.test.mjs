// Checks supabase/config.jsonc against the rules M0.2 sets: no schema exposed through the Data API (D-111), so
// GraphQL is off too; nothing reachable without an explicit grant; Postgres 17.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CONFIG = join(dirname(fileURLToPath(import.meta.url)), '..', 'supabase', 'config.jsonc');

// JSONC → JSON: drops // and /* */ comments outside strings, then trailing commas before } or ].
function parseJsonc(text) {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') j += text[j] === '\\' ? 2 : 1;
      out += text.slice(i, j + 1);
      i = j;
    } else if (c === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++;
      out += '\n';
    } else if (c === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2);
      i = end === -1 ? text.length : end + 1;
    } else {
      out += c;
    }
  }
  return JSON.parse(out.replace(/,(\s*[}\]])/g, '$1'));
}

const config = parseJsonc(readFileSync(CONFIG, 'utf8'));

test('parseJsonc keeps // inside strings and drops comments and trailing commas', () => {
  assert.deepEqual(parseJsonc('{ "u": "https://x//y", // c\n /* b */ "a": [1, 2,], }'), {
    u: 'https://x//y',
    a: [1, 2],
  });
});

test('the Data API is off and exposes no schema, so GraphQL is off too (D-111)', () => {
  assert.equal(config.api.enabled, false);
  assert.deepEqual(config.api.schemas, []);
});

test('new objects are not exposed without an explicit grant (D-111)', () => {
  assert.equal(config.api.auto_expose_new_tables, false);
});

test('Postgres 17', () => {
  assert.equal(config.db.major_version, 17);
});

test('email is the only sign-in method in the local stack until M1.3c', () => {
  assert.equal(config.auth.email.enabled, true);
  assert.equal(config.auth.enable_anonymous_sign_ins, false);
  assert.equal(config.auth.sms.enabled, false);
  for (const [name, provider] of Object.entries(config.auth.external ?? {})) {
    assert.equal(provider.enabled, false, `external provider ${name} must be off`);
  }
});
