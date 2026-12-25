// Tests for scripts/role-password.mjs: the SCRAM-SHA-256 verifier must be the one Postgres would compute, so a login
// with the password succeeds, and the script must refuse to run anywhere but a person's terminal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { alterRoleStatement, generatePassword, scramVerifier, withSaveLines } from './role-password.mjs';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'role-password.mjs');

// RFC 7677 §3: user "user", password "pencil", salt W22ZaJ0SNY7soEsUEjb6gQ==, 4096 iterations. A server holding only
// StoredKey and ServerKey accepts the client proof and answers with the server signature given there.
test('the verifier passes the RFC 7677 SCRAM-SHA-256 exchange', () => {
  const verifier = scramVerifier('pencil', Buffer.from('W22ZaJ0SNY7soEsUEjb6gQ==', 'base64'), 4096);
  const m = /^SCRAM-SHA-256\$4096:([A-Za-z0-9+/=]+)\$([A-Za-z0-9+/=]+):([A-Za-z0-9+/=]+)$/.exec(verifier);
  assert.ok(m, verifier);
  assert.equal(m[1], 'W22ZaJ0SNY7soEsUEjb6gQ==');
  const storedKey = Buffer.from(m[2], 'base64');
  const serverKey = Buffer.from(m[3], 'base64');

  const authMessage = [
    'n=user,r=rOprNGfwEbeRWgbNEkqO',
    'r=rOprNGfwEbeRWgbNEkqO%hvYDpWUa2RaTCAfuxFIlj)hNlF$k0,s=W22ZaJ0SNY7soEsUEjb6gQ==,i=4096',
    'c=biws,r=rOprNGfwEbeRWgbNEkqO%hvYDpWUa2RaTCAfuxFIlj)hNlF$k0',
  ].join(',');
  const proof = Buffer.from('dHzbZapWIk4jUhN+Ute9ytag9zjfMHgsqmmiz7AndVQ=', 'base64');

  // What Postgres does: recover the client key from the proof and compare its hash with StoredKey.
  const clientSignature = createHmac('sha256', storedKey).update(authMessage).digest();
  const clientKey = Buffer.from(proof.map((b, i) => b ^ clientSignature[i]));
  assert.deepEqual(createHash('sha256').update(clientKey).digest(), storedKey, 'client proof accepted');

  const serverSignature = createHmac('sha256', serverKey).update(authMessage).digest('base64');
  assert.equal(serverSignature, '6rriTRBi23WpRR/wtup+mMhUZUn/dB5nLTJRsjl95G4=', 'server signature matches');
});

test('generated passwords are long, random and need no quoting in SQL', () => {
  const a = generatePassword();
  const b = generatePassword();
  assert.ok(a.length >= 40, a.length);
  assert.match(a, /^[A-Za-z0-9_-]+$/);
  assert.notEqual(a, b);
});

test('the statement carries only the verifier, never the password', () => {
  const password = generatePassword();
  const verifier = scramVerifier(password, Buffer.alloc(16, 7), 4096);
  const sql = alterRoleStatement('veryheard_api', verifier);
  assert.equal(sql, `alter role veryheard_api with password '${verifier}';`);
  assert.ok(!sql.includes(password));
});

test('veryheard_ingest is an allowed login role too (D-231)', () => {
  const verifier = scramVerifier(generatePassword(), Buffer.alloc(16, 7), 4096);
  assert.equal(
    alterRoleStatement('veryheard_ingest', verifier),
    `alter role veryheard_ingest with password '${verifier}';`,
  );
});

test('the ingest role is told to save its password as INGEST_DATABASE_URL, the API keeps its own lines', () => {
  const lines = ['', 'api line 1', 'api line 2', '', 'password'];
  assert.deepEqual(withSaveLines('veryheard_api', lines), lines);
  const ingest = withSaveLines('veryheard_ingest', lines);
  assert.equal(ingest[0], '');
  assert.match(ingest[1], /^1\. Password for veryheard_ingest\. .*INGEST_DATABASE_URL/);
  assert.ok(ingest.some((l) => l.includes('veryheard_ingest.<ref>')));
  assert.ok(!ingest.includes('api line 1') && !ingest.includes('api line 2'));
  assert.deepEqual(ingest.slice(-2), ['', 'password']);
});

test('only the allowed login roles are accepted', () => {
  assert.throws(() => alterRoleStatement('postgres', 'SCRAM-SHA-256$4096:a$b:c'), /only veryheard_api/);
  assert.throws(() => alterRoleStatement("veryheard_api'; drop", 'SCRAM-SHA-256$4096:a$b:c'), /only veryheard_api/);
  assert.throws(
    () => alterRoleStatement('service_worker', 'SCRAM-SHA-256$4096:a$b:c'),
    /only veryheard_api, veryheard_ingest/,
  );
});

test('the script refuses to run without a terminal (an agent or a pipe never sees a password)', () => {
  const r = spawnSync(process.execPath, [SCRIPT, 'veryheard_api'], { encoding: 'utf8' });
  assert.notEqual(r.status, 0);
  assert.equal(r.stdout, '');
  assert.match(r.stderr, /needs a terminal/);
});

test('the script refuses an unknown role before anything else', () => {
  const r = spawnSync(process.execPath, [SCRIPT, 'postgres'], { encoding: 'utf8' });
  assert.notEqual(r.status, 0);
  assert.equal(r.stdout, '');
  assert.match(r.stderr, /only veryheard_api/);
});
