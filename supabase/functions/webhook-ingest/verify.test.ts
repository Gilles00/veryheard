import assert from 'node:assert/strict';
import { bytesToHex, concatBytes, hmacSha256, utf8 } from '../_shared/crypto.ts';
import { metaVerifier, stripeVerifier } from './verify.ts';

const SECRET = 'whsec_test_secret';
const NOW = 1_767_000_000;
const BODY = utf8('{"id":"evt_1","type":"invoice.paid"}');

async function stripeSig(t: number, body = BODY, secret = SECRET): Promise<string> {
  return bytesToHex(await hmacSha256(secret, concatBytes(utf8(`${t}.`), body)));
}

function headers(name: string, value: string): Headers {
  return new Headers({ [name]: value });
}

Deno.test('Stripe: a valid signature passes', async () => {
  const verify = stripeVerifier(SECRET);
  const h = headers('stripe-signature', `t=${NOW},v1=${await stripeSig(NOW)}`);
  assert.deepEqual(await verify(h, BODY, NOW), { ok: true });
});

Deno.test('Stripe: any one of several v1 signatures may match; v0 is ignored', async () => {
  const verify = stripeVerifier(SECRET);
  const other = await stripeSig(NOW, BODY, 'whsec_old');
  const h = headers('stripe-signature', `t=${NOW}, v0=${'0'.repeat(64)}, v1=${other}, v1=${await stripeSig(NOW)}`);
  assert.deepEqual(await verify(h, BODY, NOW), { ok: true });
});

Deno.test('Stripe: a wrong secret, a changed body or a changed timestamp fails', async () => {
  const verify = stripeVerifier(SECRET);
  const wrongSecret = headers('stripe-signature', `t=${NOW},v1=${await stripeSig(NOW, BODY, 'whsec_other')}`);
  assert.deepEqual(await verify(wrongSecret, BODY, NOW), { ok: false, reason: 'bad_signature' });
  const good = headers('stripe-signature', `t=${NOW},v1=${await stripeSig(NOW)}`);
  assert.deepEqual(await verify(good, utf8('{"id":"evt_2"}'), NOW), { ok: false, reason: 'bad_signature' });
  const shifted = headers('stripe-signature', `t=${NOW + 1},v1=${await stripeSig(NOW)}`);
  assert.deepEqual(await verify(shifted, BODY, NOW), { ok: false, reason: 'bad_signature' });
});

Deno.test('Stripe: a timestamp more than 300 s away is refused, either side', async () => {
  const verify = stripeVerifier(SECRET);
  for (const t of [NOW - 301, NOW + 301]) {
    const h = headers('stripe-signature', `t=${t},v1=${await stripeSig(t)}`);
    assert.deepEqual(await verify(h, BODY, NOW), { ok: false, reason: 'stale_timestamp' });
  }
  const edge = headers('stripe-signature', `t=${NOW - 300},v1=${await stripeSig(NOW - 300)}`);
  assert.deepEqual(await verify(edge, BODY, NOW), { ok: true });
});

Deno.test('Stripe: missing or malformed headers fail without throwing', async () => {
  const verify = stripeVerifier(SECRET);
  assert.deepEqual(await verify(new Headers(), BODY, NOW), { ok: false, reason: 'missing_header' });
  const sig = await stripeSig(NOW);
  for (
    const value of [
      '',
      'garbage',
      `v1=${sig}`,
      `t=${NOW}`,
      `t=abc,v1=${sig}`,
      `t=${NOW},t=${NOW},v1=${sig}`,
      `t=${NOW},v1=${sig.slice(2)}`,
      `t=${NOW},v1=${'z'.repeat(64)}`,
      `t=${NOW},` + Array(9).fill(`v1=${sig}`).join(','),
      `t=${NOW},v1=${sig},x=${'a'.repeat(2048)}`,
    ]
  ) {
    assert.deepEqual(await verify(headers('stripe-signature', value), BODY, NOW), {
      ok: false,
      reason: 'malformed_header',
    }, value.slice(0, 40));
  }
});

Deno.test('Stripe: an unset secret refuses everything', async () => {
  const h = headers('stripe-signature', `t=${NOW},v1=${await stripeSig(NOW)}`);
  assert.deepEqual(await stripeVerifier(undefined)(h, BODY, NOW), { ok: false, reason: 'secret_unset' });
  assert.deepEqual(await stripeVerifier('')(h, BODY, NOW), { ok: false, reason: 'secret_unset' });
});

Deno.test('Meta: a valid signature passes; a wrong one, a changed body or a bad header fails', async () => {
  const verify = metaVerifier('app_secret');
  const sig = bytesToHex(await hmacSha256('app_secret', BODY));
  assert.deepEqual(await verify(headers('x-hub-signature-256', `sha256=${sig}`), BODY, NOW), { ok: true });
  assert.deepEqual(await verify(headers('x-hub-signature-256', `sha256=${sig}`), utf8('{}'), NOW), {
    ok: false,
    reason: 'bad_signature',
  });
  const wrong = bytesToHex(await hmacSha256('other', BODY));
  assert.deepEqual(await verify(headers('x-hub-signature-256', `sha256=${wrong}`), BODY, NOW), {
    ok: false,
    reason: 'bad_signature',
  });
  assert.deepEqual(await verify(new Headers(), BODY, NOW), { ok: false, reason: 'missing_header' });
  for (const value of [sig, `sha1=${sig}`, `sha256=${sig.slice(1)}`, 'sha256=']) {
    assert.deepEqual(await verify(headers('x-hub-signature-256', value), BODY, NOW), {
      ok: false,
      reason: 'malformed_header',
    });
  }
  assert.deepEqual(await metaVerifier(undefined)(headers('x-hub-signature-256', `sha256=${sig}`), BODY, NOW), {
    ok: false,
    reason: 'secret_unset',
  });
});
