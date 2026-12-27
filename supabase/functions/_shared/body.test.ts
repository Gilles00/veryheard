import assert from 'node:assert/strict';
import { ONE_MEGABYTE, readBodyLimited } from './body.ts';

function streamOf(chunks: Uint8Array[]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
}

Deno.test('returns the exact bytes of a body within the limit', async () => {
  const body = new Uint8Array([0, 1, 2, 255, 10, 13]);
  const result = await readBodyLimited(new Request('http://x/', { method: 'POST', body }));
  assert.deepEqual(result, { ok: true, bytes: body });
});

Deno.test('accepts a body of exactly 1 MB', async () => {
  const result = await readBodyLimited(
    new Request('http://x/', { method: 'POST', body: new Uint8Array(ONE_MEGABYTE) }),
  );
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.bytes.byteLength, ONE_MEGABYTE);
});

Deno.test('refuses a declared Content-Length over the limit before reading', async () => {
  let pulled = false;
  // highWaterMark 0: the stream pulls only when someone reads it.
  const body = new ReadableStream(
    {
      pull() {
        pulled = true;
      },
    },
    { highWaterMark: 0 },
  );
  const req = new Request('http://x/', { method: 'POST', body, headers: { 'content-length': '1048577' } });
  assert.deepEqual(await readBodyLimited(req), { ok: false, reason: 'too_large' });
  assert.equal(pulled, false);
});

Deno.test('refuses a streamed body that passes the limit without a Content-Length', async () => {
  const chunk = new Uint8Array(512 * 1024);
  const req = new Request('http://x/', { method: 'POST', body: streamOf([chunk, chunk, new Uint8Array(1)]) });
  assert.deepEqual(await readBodyLimited(req), { ok: false, reason: 'too_large' });
});

Deno.test('refuses a malformed Content-Length', async () => {
  const req = new Request('http://x/', { method: 'POST', body: 'a', headers: { 'content-length': '1e9' } });
  assert.deepEqual(await readBodyLimited(req), { ok: false, reason: 'unreadable' });
});

Deno.test('an empty body is zero bytes', async () => {
  assert.deepEqual(await readBodyLimited(new Request('http://x/', { method: 'POST' })), {
    ok: true,
    bytes: new Uint8Array(0),
  });
});
