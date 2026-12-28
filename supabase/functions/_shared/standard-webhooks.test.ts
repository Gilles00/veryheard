import assert from 'node:assert/strict';
import { utf8 } from './crypto.ts';
import { verifyStandardWebhook } from './standard-webhooks.ts';

// The example from the Standard Webhooks specification.
const SECRET = 'whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw';
const ID = 'msg_p5jXN8AQM9LWM0D4loKWxJek';
const TIMESTAMP = 1614265330;
const BODY = utf8('{"test": 2432232314}');
const SIGNATURE = 'v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=';

function headers(signature = SIGNATURE, id = ID, timestamp = String(TIMESTAMP)): Headers {
  return new Headers({ 'webhook-id': id, 'webhook-timestamp': timestamp, 'webhook-signature': signature });
}

Deno.test("the specification's example verifies, with or without Supabase's v1, prefix on the secret", async () => {
  assert.deepEqual(await verifyStandardWebhook(SECRET, headers(), BODY, TIMESTAMP), { ok: true });
  assert.deepEqual(await verifyStandardWebhook(`v1,${SECRET}`, headers(), BODY, TIMESTAMP), { ok: true });
});

Deno.test('any one of several signatures may match; other schemes are skipped', async () => {
  const other = 'v1,' + btoa(String.fromCharCode(...new Uint8Array(32)));
  const list = `v1a,abc ${other} ${SIGNATURE}`;
  assert.deepEqual(await verifyStandardWebhook(SECRET, headers(list), BODY, TIMESTAMP), { ok: true });
});

Deno.test('a changed body, id or timestamp, or another secret, fails', async () => {
  const bad = { ok: false, reason: 'bad_signature' };
  assert.deepEqual(await verifyStandardWebhook(SECRET, headers(), utf8('{"test": 2432232315}'), TIMESTAMP), bad);
  assert.deepEqual(await verifyStandardWebhook(SECRET, headers(SIGNATURE, 'msg_other'), BODY, TIMESTAMP), bad);
  assert.deepEqual(
    await verifyStandardWebhook(SECRET, headers(SIGNATURE, ID, String(TIMESTAMP + 1)), BODY, TIMESTAMP),
    bad,
  );
  assert.deepEqual(
    await verifyStandardWebhook('whsec_' + btoa('another-secret-of-24-b'), headers(), BODY, TIMESTAMP),
    bad,
  );
});

Deno.test('a timestamp more than 300 s away is refused, either side', async () => {
  for (const now of [TIMESTAMP + 301, TIMESTAMP - 301]) {
    assert.deepEqual(await verifyStandardWebhook(SECRET, headers(), BODY, now), {
      ok: false,
      reason: 'stale_timestamp',
    });
  }
  assert.deepEqual(await verifyStandardWebhook(SECRET, headers(), BODY, TIMESTAMP + 300), { ok: true });
});

Deno.test('missing or malformed headers fail without throwing', async () => {
  assert.deepEqual(await verifyStandardWebhook(SECRET, new Headers(), BODY, TIMESTAMP), {
    ok: false,
    reason: 'missing_header',
  });
  const cases: Array<[string, string, string]> = [
    ['', ID, String(TIMESTAMP)],
    ['g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=', ID, String(TIMESTAMP)],
    ['v1,not*base64', ID, String(TIMESTAMP)],
    ['v1,' + btoa('short'), ID, String(TIMESTAMP)],
    ['v1a,abc', ID, String(TIMESTAMP)],
    [Array(9).fill(SIGNATURE).join(' '), ID, String(TIMESTAMP)],
    [SIGNATURE, 'has space', String(TIMESTAMP)],
    [SIGNATURE, ID, '16142653.30'],
    [SIGNATURE + ' ' + 'x'.repeat(2048), ID, String(TIMESTAMP)],
  ];
  for (const [signature, id, timestamp] of cases) {
    assert.deepEqual(await verifyStandardWebhook(SECRET, headers(signature, id, timestamp), BODY, TIMESTAMP), {
      ok: false,
      reason: 'malformed_header',
    }, signature.slice(0, 30));
  }
});

Deno.test('an unset or unusable secret refuses everything', async () => {
  for (const secret of [undefined, '', 'whsec_', 'whsec_not base64', 'whsec_' + btoa('too-short')]) {
    assert.deepEqual(await verifyStandardWebhook(secret, headers(), BODY, TIMESTAMP), {
      ok: false,
      reason: 'secret_unset',
    });
  }
});

Deno.test('during a rotation either of two |-separated secrets verifies; more than two refuse everything', async () => {
  const other = 'v1,whsec_' + btoa('a-second-secret-for-rotation');
  assert.deepEqual(await verifyStandardWebhook(`${other}|v1,${SECRET}`, headers(), BODY, TIMESTAMP), { ok: true });
  assert.deepEqual(await verifyStandardWebhook(`v1,${SECRET} | ${other}`, headers(), BODY, TIMESTAMP), { ok: true });
  assert.deepEqual(await verifyStandardWebhook(`${other}|${other}`, headers(), BODY, TIMESTAMP), {
    ok: false,
    reason: 'bad_signature',
  });
  assert.deepEqual(await verifyStandardWebhook(`${other}|${other}|${SECRET}`, headers(), BODY, TIMESTAMP), {
    ok: false,
    reason: 'secret_unset',
  });
  assert.deepEqual(await verifyStandardWebhook(`${SECRET}|not base64!`, headers(), BODY, TIMESTAMP), {
    ok: false,
    reason: 'secret_unset',
  });
});
