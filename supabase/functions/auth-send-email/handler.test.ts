import assert from 'node:assert/strict';
import { bytesToHex, hmacSha256, utf8 } from '../_shared/crypto.ts';
import type { EmailSender, SendResult } from './brevo.ts';
import type { OutgoingEmail } from './email.ts';
import { createHandler, type LogLine } from './handler.ts';

const KEY = utf8('a-test-hook-key-of-32-bytes-long');
const SECRET = `v1,whsec_${btoa(String.fromCharCode(...KEY))}`;
const NOW = 1_767_000_000;
const URL_ = 'https://ref.supabase.co/functions/v1/auth-send-email';

function hexToB64(hex: string): string {
  return btoa(String.fromCharCode(...hex.match(/../g)!.map((h) => parseInt(h, 16))));
}

async function signed(body: string, t = NOW, id = 'msg_1'): Promise<Request> {
  const mac = bytesToHex(await hmacSha256(KEY, utf8(`${id}.${t}.${body}`)));
  return new Request(URL_, {
    method: 'POST',
    body,
    headers: { 'webhook-id': id, 'webhook-timestamp': String(t), 'webhook-signature': `v1,${hexToB64(mac)}` },
  });
}

function fakeSender(results: SendResult[] = []) {
  const sent: OutgoingEmail[] = [];
  const sender: EmailSender & { sent: OutgoingEmail[] } = {
    sent,
    send(email) {
      sent.push(email);
      return Promise.resolve(results.shift() ?? { ok: true });
    },
  };
  return sender;
}

function setup(sender: EmailSender | null = fakeSender(), hookSecret: string | undefined = SECRET) {
  const logs: LogLine[] = [];
  const handler = createHandler({ hookSecret, sender, now: () => NOW, log: (l) => logs.push(l) });
  return { handler, logs };
}

const PAYLOAD = JSON.stringify({
  user: { id: 'user-uuid-1', email: 'stanley@example.com' },
  email_data: { email_action_type: 'magiclink', token: '482910', token_hash: 'hash-1' },
});

async function errorOf(res: Response) {
  return { status: res.status, body: await res.json() };
}

Deno.test('a signed code request sends one email and answers 200 {}; the log holds no address, code or id', async () => {
  const sender = fakeSender();
  const { handler, logs } = setup(sender);
  const res = await handler(await signed(PAYLOAD));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), {});
  assert.deepEqual(sender.sent.map((e) => [e.to, e.subject]), [['stanley@example.com', 'Your Veryheard code']]);
  assert.match(sender.sent[0].text, /^Your code is 482910\./);
  assert.deepEqual(logs, [{ logger: 'auth-send-email', level: 'info', action: 'magiclink', event: 'sent' }]);
});

Deno.test('a bad, stale or missing signature is 401 and sends nothing', async () => {
  const sender = fakeSender();
  const { handler } = setup(sender);
  const tampered = await signed(PAYLOAD);
  const forged = new Request(URL_, {
    method: 'POST',
    body: PAYLOAD.replace('482910', '000000'),
    headers: tampered.headers,
  });
  for (const req of [forged, await signed(PAYLOAD, NOW - 301), new Request(URL_, { method: 'POST', body: PAYLOAD })]) {
    assert.deepEqual(await errorOf(await handler(req)), {
      status: 401,
      body: { error: { http_code: 401, message: 'Invalid signature' } },
    });
  }
  assert.deepEqual(sender.sent, []);
});

Deno.test('an unset hook secret refuses every request', async () => {
  for (const hookSecret of [undefined, '']) {
    const handler = createHandler({ hookSecret, sender: fakeSender(), now: () => NOW, log: () => {} });
    assert.equal((await handler(await signed(PAYLOAD))).status, 401);
  }
});

Deno.test('a signed request for a type D-232 does not cover, or not the hook shape, is 400', async () => {
  const sender = fakeSender();
  const { handler } = setup(sender);
  const recovery = PAYLOAD.replace('magiclink', 'recovery');
  for (const body of [recovery, '{"user":{}}', 'not json', '[]']) {
    assert.deepEqual(await errorOf(await handler(await signed(body))), {
      status: 400,
      body: { error: { http_code: 400, message: 'Unsupported email' } },
    });
  }
  assert.deepEqual(sender.sent, []);
});

Deno.test('no Brevo key or a Brevo failure is 503 with a fixed message; the log keeps only the status', async () => {
  const unset = setup(null);
  assert.deepEqual(await errorOf(await unset.handler(await signed(PAYLOAD))), {
    status: 503,
    body: { error: { http_code: 503, message: 'Email unavailable' } },
  });
  assert.deepEqual(unset.logs, [{
    logger: 'auth-send-email',
    level: 'warn',
    action: 'magiclink',
    event: 'brevo_unset',
    held_back: 0,
  }]);

  const failing = setup(fakeSender([{ ok: false, status: 401 }]));
  assert.equal((await failing.handler(await signed(PAYLOAD))).status, 503);
  assert.deepEqual(failing.logs, [
    {
      logger: 'auth-send-email',
      level: 'error',
      action: 'magiclink',
      event: 'brevo_failed',
      status: 401,
      held_back: 0,
    },
  ]);
  const text = JSON.stringify([...unset.logs, ...failing.logs]);
  assert.ok(!/stanley|482910|user-uuid-1|hash-1/.test(text), text);
});

Deno.test('secure email change sends both emails; a failure on the second is 503', async () => {
  const body = JSON.stringify({
    user: { id: 'u', email: 'old@example.com', new_email: 'new@example.com' },
    email_data: { email_action_type: 'email_change', token: '111111', token_new: '222222', token_hash: 'h' },
  });
  const sender = fakeSender();
  assert.equal((await setup(sender).handler(await signed(body))).status, 200);
  assert.deepEqual(sender.sent.map((e) => e.to), ['old@example.com', 'new@example.com']);
  const second = fakeSender([{ ok: true }, { ok: false, status: 0 }]);
  assert.equal((await setup(second).handler(await signed(body))).status, 503);
});

Deno.test('other methods are 405 with Allow; a body over 1 MB is 413', async () => {
  const { handler } = setup();
  const res = await handler(new Request(URL_));
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('allow'), 'POST');
  const big = await handler(new Request(URL_, { method: 'POST', body: new Uint8Array(1_048_577) }));
  assert.deepEqual(await errorOf(big), {
    status: 413,
    body: { error: { http_code: 413, message: 'Payload too large' } },
  });
});

Deno.test('a crash is 503 and one error line carrying the exception, for Sentry', async () => {
  const calls: [LogLine, unknown][] = [];
  const sender: EmailSender = { send: () => Promise.reject(new TypeError('socket closed')) };
  const handler = createHandler({ hookSecret: SECRET, sender, now: () => NOW, log: (l, e) => calls.push([l, e]) });
  assert.equal((await handler(await signed(PAYLOAD))).status, 503);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0]![0], { logger: 'auth-send-email', level: 'error', action: 'unknown', event: 'internal' });
  assert.ok(calls[0]![1] instanceof TypeError);
});
