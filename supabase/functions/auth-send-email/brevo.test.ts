import assert from 'node:assert/strict';
import { BREVO_URL, brevoSender } from './brevo.ts';

const EMAIL = { to: 'stanley@example.com', subject: 'Your Veryheard code', text: 'Your code is 123456.\n' };

function fakeFetch(answer: Response | Error) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fn = ((url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
  }) as typeof fetch;
  return { fn, calls };
}

Deno.test('sends one text-only email to the fixed Brevo host with the key in a header, refusing redirects', async () => {
  const fake = fakeFetch(new Response('{"messageId":"<x@smtp>"}', { status: 201 }));
  assert.deepEqual(await brevoSender('brevo-key-1', fake.fn).send(EMAIL), { ok: true });
  assert.equal(fake.calls.length, 1);
  const { url, init } = fake.calls[0];
  assert.equal(url, BREVO_URL);
  assert.equal(url, 'https://api.brevo.com/v3/smtp/email');
  assert.equal(init.method, 'POST');
  assert.equal(init.redirect, 'error');
  assert.ok(init.signal instanceof AbortSignal);
  assert.equal(new Headers(init.headers).get('api-key'), 'brevo-key-1');
  assert.deepEqual(JSON.parse(String(init.body)), {
    sender: { name: 'Veryheard', email: 'no-reply@mail.veryheard.com' },
    replyTo: { email: 'support@veryheard.com' },
    to: [{ email: 'stanley@example.com' }],
    subject: 'Your Veryheard code',
    textContent: 'Your code is 123456.\n',
  });
});

Deno.test('a refusal returns only its status; no answer returns status 0', async () => {
  const refused = fakeFetch(new Response('{"code":"unauthorized","message":"Key not found"}', { status: 401 }));
  assert.deepEqual(await brevoSender('k', refused.fn).send(EMAIL), { ok: false, status: 401 });
  const down = fakeFetch(new TypeError('network'));
  assert.deepEqual(await brevoSender('k', down.fn).send(EMAIL), { ok: false, status: 0 });
});
