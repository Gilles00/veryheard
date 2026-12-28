import assert from 'node:assert/strict';
import { bytesToHex, concatBytes, hmacSha256, sha256, utf8 } from '../_shared/crypto.ts';
import { classifyDbError, createHandler, type IngestDb, type LogLine } from './handler.ts';

const STRIPE_SECRET = 'whsec_handler_test';
const META_SECRET = 'meta_handler_test';
const BASE = 'https://ref.supabase.co/webhook-ingest';

function setup(db: IngestDb | null = fakeDb()) {
  const logs: LogLine[] = [];
  const errors: unknown[] = [];
  const clock = { now: 1_767_000_000 };
  const handler = createHandler({
    db,
    secrets: { stripe: STRIPE_SECRET, meta: META_SECRET },
    now: () => clock.now,
    log: (line, error) => {
      logs.push(line);
      if (error !== undefined) errors.push(error);
    },
  });
  return { handler, logs, errors, clock };
}

function fakeDb(answers: Array<boolean | Error | { code: string; message?: string }> = []) {
  const calls: Array<[string, string, string]> = [];
  const db: IngestDb & { calls: typeof calls } = {
    calls,
    ingest(provider, eventId, body) {
      calls.push([provider, eventId, body]);
      const answer = answers.shift() ?? true;
      return typeof answer === 'boolean' ? Promise.resolve(answer) : Promise.reject(answer);
    },
  };
  return db;
}

async function stripeRequest(body: string, t = 1_767_000_000, path = '/stripe'): Promise<Request> {
  const sig = bytesToHex(await hmacSha256(STRIPE_SECRET, concatBytes(utf8(`${t}.`), utf8(body))));
  return new Request(BASE + path, { method: 'POST', body, headers: { 'stripe-signature': `t=${t},v1=${sig}` } });
}

async function metaRequest(body: string): Promise<Request> {
  const sig = bytesToHex(await hmacSha256(META_SECRET, utf8(body)));
  return new Request(`${BASE}/meta`, { method: 'POST', body, headers: { 'x-hub-signature-256': `sha256=${sig}` } });
}

const EVENT = '{"id":"evt_123","type":"invoice.paid","amount":12345678901234567890}';

Deno.test('Stripe: a signed event is stored with its id and exact raw text, answered 200', async () => {
  const db = fakeDb();
  const { handler, logs } = setup(db);
  const res = await handler(await stripeRequest(EVENT));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { received: true });
  assert.deepEqual(db.calls, [['stripe', 'evt_123', EVENT]]);
  assert.deepEqual(logs, []);
});

Deno.test('a replay is answered exactly like a first delivery', async () => {
  const { handler } = setup(fakeDb([true, false]));
  const first = await handler(await stripeRequest(EVENT));
  const replay = await handler(await stripeRequest(EVENT));
  assert.equal(replay.status, first.status);
  assert.deepEqual(await replay.json(), await first.json());
});

Deno.test('the /functions/v1 prefix and a trailing slash route the same', async () => {
  const { handler } = setup();
  assert.equal((await handler(await stripeRequest(EVENT, undefined, '/stripe/'))).status, 200);
  const req = await stripeRequest(EVENT);
  const prefixed = new Request('https://ref.supabase.co/functions/v1/webhook-ingest/stripe', req);
  assert.equal((await handler(prefixed)).status, 200);
});

Deno.test('Meta: a signed event is stored under the SHA-256 of its raw body', async () => {
  const db = fakeDb();
  const { handler } = setup(db);
  const body = '{"object":"page","entry":[{"id":"1","time":1}]}';
  assert.equal((await handler(await metaRequest(body))).status, 200);
  assert.deepEqual(db.calls, [['meta', bytesToHex(await sha256(utf8(body))), body]]);
});

Deno.test('a bad signature is 401, stores nothing, and logs once a minute per route and reason', async () => {
  const db = fakeDb();
  const { handler, logs, clock } = setup(db);
  const forged = () =>
    new Request(`${BASE}/stripe`, {
      method: 'POST',
      body: EVENT,
      headers: { 'stripe-signature': `t=${clock.now},v1=${'0'.repeat(64)}` },
    });
  assert.equal((await handler(forged())).status, 401);
  assert.equal((await handler(forged())).status, 401);
  assert.equal((await handler(forged())).status, 401);
  clock.now += 60;
  assert.equal((await handler(forged())).status, 401);
  assert.deepEqual(db.calls, []);
  assert.deepEqual(logs, [
    { logger: 'webhook-ingest', level: 'warn', route: 'stripe', event: 'bad_signature', held_back: 0 },
    { logger: 'webhook-ingest', level: 'warn', route: 'stripe', event: 'bad_signature', held_back: 2 },
  ]);
});

Deno.test('unknown routes are 404; other methods are 405 with Allow', async () => {
  const { handler } = setup();
  assert.equal((await handler(new Request(`${BASE}/paypal`, { method: 'POST' }))).status, 404);
  assert.equal((await handler(new Request('https://ref.supabase.co/other/stripe', { method: 'POST' }))).status, 404);
  const res = await handler(new Request(`${BASE}/stripe`));
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('allow'), 'POST');
});

Deno.test('a body over 1 MB is 413 and never verified or stored', async () => {
  const db = fakeDb();
  const { handler } = setup(db);
  const res = await handler(new Request(`${BASE}/stripe`, { method: 'POST', body: new Uint8Array(1_048_577) }));
  assert.equal(res.status, 413);
  assert.deepEqual(db.calls, []);
});

Deno.test('a signed body that is not a JSON object or has no usable id is 400', async () => {
  const db = fakeDb();
  const { handler } = setup(db);
  for (
    const body of ['not json', '[1,2]', 'null', '{"type":"x"}', '{"id":"has space"}', `{"id":"${'a'.repeat(256)}"}`]
  ) {
    assert.equal((await handler(await stripeRequest(body))).status, 400, body);
  }
  assert.deepEqual(db.calls, []);
});

Deno.test('database failures map to 400, 503 or 500 and log only a code', async () => {
  const cases: Array<[Error | { code: string; message?: string }, number]> = [
    [{ code: 'P0001', message: 'VALIDATION_FAILED' }, 400],
    [{ code: '22P05', message: 'unsupported Unicode escape: evt_123' }, 400],
    [{ code: '57014', message: 'canceling statement due to statement timeout' }, 503],
    [{ code: 'CONNECT_TIMEOUT', message: 'write CONNECT_TIMEOUT db.example:6543' }, 503],
    [{ code: 'ECONNREFUSED' }, 503],
    [{ code: '42501', message: 'permission denied for function ingest_provider_event' }, 500],
    [new Error('boom evt_123'), 500],
  ];
  for (const [error, status] of cases) {
    const { handler, logs, errors } = setup(fakeDb([error]));
    assert.equal((await handler(await stripeRequest(EVENT))).status, status);
    const text = JSON.stringify(logs);
    assert.equal(logs.length, 1);
    assert.equal(logs[0]!.level, status === 400 ? 'warn' : 'error'); // error lines become Sentry events (D-208)
    assert.deepEqual(errors, []); // the database's message never reaches Sentry
    assert.ok(!text.includes('evt_123') && !text.includes('timeout') && !text.includes('6543'), text);
  }
});

Deno.test('two different database failures in one minute are both logged', async () => {
  const { handler, logs } = setup(fakeDb([{ code: '08006' }, { code: '57014' }, { code: '57014' }]));
  for (let i = 0; i < 3; i++) await handler(await stripeRequest(EVENT));
  assert.deepEqual(logs.map((l) => l.code), ['08006', '57014']);
});

Deno.test('a crash is 500 and one error line carrying the exception, for Sentry', async () => {
  const { handler, logs, errors } = setup();
  const broken = {
    get url(): string {
      throw new TypeError('no url');
    },
  } as unknown as Request;
  assert.equal((await handler(broken)).status, 500);
  assert.deepEqual(logs, [{ logger: 'webhook-ingest', level: 'error', route: 'any', event: 'internal' }]);
  assert.ok(errors[0] instanceof TypeError);
});

Deno.test('no database configured is 503', async () => {
  const { handler } = setup(null);
  assert.equal((await handler(await stripeRequest(EVENT))).status, 503);
});

Deno.test('/voice and /sms answer 501 to POST', async () => {
  const { handler } = setup();
  for (const route of ['voice', 'sms']) {
    assert.equal((await handler(new Request(`${BASE}/${route}`, { method: 'POST', body: '{}' }))).status, 501);
  }
});

Deno.test('/email: Brevo token and address pass to 501 until M6.3; anything else is 401 and logged without values', async () => {
  const db = fakeDb();
  const logs: LogLine[] = [];
  const handler = createHandler({
    db,
    secrets: { brevoToken: 'brevo-token-1' },
    now: () => 0,
    log: (l) => logs.push(l),
  });
  const post = (headers: Record<string, string>) =>
    handler(new Request(`${BASE}/email`, { method: 'POST', body: '{"event":"hard_bounce"}', headers }));
  assert.equal(
    (await post({ authorization: 'Bearer brevo-token-1', 'cf-connecting-ip': '172.246.240.9' })).status,
    501,
  );
  assert.equal(
    (await post({ authorization: 'Bearer brevo-token-2', 'cf-connecting-ip': '172.246.240.9' })).status,
    401,
  );
  assert.equal((await post({ authorization: 'Bearer brevo-token-1', 'cf-connecting-ip': '203.0.113.7' })).status, 401);
  assert.equal((await post({ 'cf-connecting-ip': '172.246.240.9' })).status, 401);
  assert.deepEqual(db.calls, []);
  assert.deepEqual(logs.map((l) => l.event), ['bad_token', 'address_outside', 'missing_header']);
  const text = JSON.stringify(logs);
  assert.ok(!text.includes('brevo-token') && !text.includes('203.0.113.7'), text);
});

Deno.test('classifyDbError ignores codes that are not plain identifiers', () => {
  assert.deepEqual(classifyDbError({ code: 'evt 123 secret' }), { status: 500, code: 'unknown' });
  assert.deepEqual(classifyDbError(null), { status: 500, code: 'unknown' });
  assert.deepEqual(classifyDbError({ code: 'P0001', message: 'other' }), { status: 500, code: 'P0001' });
});
