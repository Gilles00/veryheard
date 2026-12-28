import assert from 'node:assert/strict';
import { bytesToHex, hexToBytes, hmacSha256, secretsEqual, sha256, timingSafeEqual, utf8 } from './crypto.ts';

Deno.test('HMAC-SHA-256 matches RFC 4231 test case 2', async () => {
  const mac = await hmacSha256('Jefe', utf8('what do ya want for nothing?'));
  assert.equal(bytesToHex(mac), '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843');
});

Deno.test('SHA-256 of "abc"', async () => {
  assert.equal(
    bytesToHex(await sha256(utf8('abc'))),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  );
});

Deno.test('timingSafeEqual compares bytes and lengths', () => {
  assert.equal(timingSafeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 3])), true);
  assert.equal(timingSafeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 4])), false);
  assert.equal(timingSafeEqual(new Uint8Array([1, 2]), new Uint8Array([1, 2, 3])), false);
  assert.equal(timingSafeEqual(new Uint8Array(0), new Uint8Array(0)), true);
});

Deno.test('secretsEqual accepts only the same secret', async () => {
  assert.equal(await secretsEqual('token-123', 'token-123'), true);
  assert.equal(await secretsEqual('token-124', 'token-123'), false);
  assert.equal(await secretsEqual('token-1234', 'token-123'), false);
  assert.equal(await secretsEqual('', 'token-123'), false);
});

Deno.test('hexToBytes round-trips and refuses non-hex', () => {
  assert.equal(bytesToHex(hexToBytes('00ff10Ab')!), '00ff10ab');
  assert.equal(hexToBytes('abc'), null);
  assert.equal(hexToBytes('zz'), null);
  assert.equal(hexToBytes('+1'), null);
  assert.deepEqual(hexToBytes(''), new Uint8Array(0));
});
