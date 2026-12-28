// The edge functions' counterpart of the API's test_log_scrubbing.py for Sentry: no email, token, number, connection
// password or later message line leaves, only US DSNs are used, and sending is limited, bounded and never throws.

import assert from 'node:assert/strict';
import {
  exceptionMessage,
  type FetchLike,
  parseDsn,
  redact,
  SENSITIVE_KEYS,
  type SentryOptions,
  sentryReporter,
} from './sentry.ts';

// Fixtures are built from parts, as in packages/core's tests, so secret scanners do not flag them.
const KEY = '0'.repeat(32);
const DSN = `https://${KEY}@o${'4'.repeat(6)}.ingest.us.sentry.io/${'5'.repeat(6)}`;
const EMAIL = 'maya.chen@veryheard.test';
const JWT = ['eyJ' + 'hbGciOiJIUzI1NiJ9', 'eyJzdWIiOiIxMjMifQ', 'c2lnbmF0dXJl'].join('.');
const CONNECTION = 'postgres://' + ['veryheard_ingest', 'not-a-password'].join(':') + '@db.x.supabase.co:6543/postgres';

interface SentEvent {
  release?: string;
  environment?: string;
  tags: Record<string, string>;
  extra: Record<string, string | number>;
  message?: { formatted: string };
  exception: { values: { type: string; value: string; stacktrace: { frames: Record<string, unknown>[] } }[] };
  [key: string]: unknown;
}

function setup(overrides: Partial<SentryOptions> = {}) {
  const sent: { url: string; init: RequestInit }[] = [];
  let t = 1_800_000_000;
  const fetch: FetchLike = (url, init) => {
    sent.push({ url, init });
    return Promise.resolve(new Response('{}'));
  };
  const options: SentryOptions = {
    dsn: DSN,
    fn: 'webhook-ingest',
    release: 'abc123',
    environment: 'staging',
    fetch,
    now: () => t,
    ...overrides,
  };
  const report = sentryReporter(options);
  assert.ok(report);
  const events = () =>
    sent.map((s) => {
      const lines = String(s.init.body).split('\n');
      assert.equal(lines.length, 3);
      return JSON.parse(lines[2]!) as SentEvent;
    });
  return { report, sent, events, tick: (seconds: number) => (t += seconds) };
}

Deno.test('only a DSN on the US ingest host turns Sentry on', () => {
  assert.deepEqual(parseDsn(DSN), {
    url: `https://o${'4'.repeat(6)}.ingest.us.sentry.io/api/${'5'.repeat(6)}/envelope/`,
    key: KEY,
  });
  for (
    const dsn of [
      undefined,
      '',
      `https://${KEY}@o${'4'.repeat(6)}.ingest.sentry.io/${'5'.repeat(6)}`,
      `https://${KEY}@o${'4'.repeat(6)}.ingest.de.sentry.io/${'5'.repeat(6)}`,
      `https://${KEY}@o${'4'.repeat(6)}.ingest.us.sentry.io.evil.test/456`,
      `http://${KEY}@o${'4'.repeat(6)}.ingest.us.sentry.io/${'5'.repeat(6)}`,
      `https://${KEY}:secret@o${'4'.repeat(6)}.ingest.us.sentry.io/${'5'.repeat(6)}`,
    ]
  ) {
    assert.equal(parseDsn(dsn), null, String(dsn));
    assert.equal(sentryReporter({ dsn, fn: 'x', fetch: () => Promise.reject(), now: () => 0 }), null);
  }
});

Deno.test('text is redacted as in packages/core, and connection-string passwords too', () => {
  assert.equal(
    redact(`user ${EMAIL} sent Bearer abc.def ${JWT} +256 700 123456 to https://x.test/a?token=1#t`),
    'user [email] sent Bearer [token] [jwt] [number] to https://x.test/a',
  );
  assert.equal(
    redact(`connect ${CONNECTION} failed`),
    'connect postgres://[credentials]@db.x.supabase.co:6543/postgres failed',
  );
  assert.equal(redact('order 12345 v2.1.0'), 'order 12345 v2.1.0');
});

Deno.test('an exception keeps its first line, redacted and cut at a word boundary', () => {
  const error = new Error(`duplicate key for ${EMAIL}\nDETAIL: Key (email)=(${EMAIL}) already exists.`);
  assert.equal(exceptionMessage(error), 'duplicate key for [email]');
  const long = exceptionMessage(new Error(`${'word '.repeat(200)}${EMAIL}`));
  assert.ok(long.length <= 501 && long.endsWith('…'));
  assert.equal(exceptionMessage('a thrown string with ' + EMAIL), '');
});

Deno.test('a crash is one envelope with the type, redacted message, frames and release, and nothing personal', async () => {
  const { report, sent, events } = setup();
  const error = new TypeError(`cannot read ${EMAIL} ${JWT}`);
  await report({ name: 'internal', error, context: { route: 'any', event: 'internal', level: 'error' } });

  assert.equal(sent.length, 1);
  assert.equal(sent[0]!.url, `https://o${'4'.repeat(6)}.ingest.us.sentry.io/api/${'5'.repeat(6)}/envelope/`);
  const headers = sent[0]!.init.headers as Record<string, string>;
  assert.match(headers['x-sentry-auth']!, new RegExp(`sentry_key=${KEY}`));
  assert.equal(headers['content-type'], 'application/x-sentry-envelope');
  assert.ok(sent[0]!.init.signal instanceof AbortSignal);

  const [event] = events();
  assert.equal(event!.release, 'abc123');
  assert.equal(event!.environment, 'staging');
  assert.deepEqual(event!.tags, { function: 'webhook-ingest', event: 'internal' });
  assert.deepEqual(event!.extra, { route: 'any', event: 'internal', level: 'error', repeats_held_back: 0 });
  const [value] = event!.exception.values;
  assert.equal(value!.type, 'TypeError');
  assert.equal(value!.value, 'cannot read [email] [jwt]');
  const frames = value!.stacktrace.frames;
  assert.ok(frames.length > 0);
  const inner = frames.at(-1)!;
  assert.equal(inner.filename, '_shared/sentry.test.ts');
  assert.equal(inner.in_app, true);
  assert.ok(frames.every((f) => !('vars' in f)));
  for (const key of ['user', 'request', 'server_name', 'contexts', 'breadcrumbs']) assert.ok(!(key in event!), key);
  const text = String(sent[0]!.init.body);
  assert.ok(!text.includes(EMAIL) && !text.includes(JWT));
});

Deno.test('an error line without an exception is a message event named after it', async () => {
  const { report, events } = setup();
  await report({ name: 'brevo_failed', context: { action: 'signup', status: 401 } });
  const [event] = events();
  assert.deepEqual(event!.message, { formatted: 'brevo_failed' });
  assert.ok(!('exception' in event!));
});

Deno.test('one event per name a minute; the next counts the ones held back', async () => {
  const { report, sent, events, tick } = setup();
  await report({ name: 'db_error', context: { code: '08006' } });
  await report({ name: 'db_error', context: { code: '08006' } });
  await report({ name: 'db_error', context: { code: '08006' } });
  await report({ name: 'brevo_failed' });
  assert.equal(sent.length, 2);
  tick(60);
  await report({ name: 'db_error', context: { code: '08006' } });
  assert.equal(sent.length, 3);
  assert.equal(events()[2]!.extra.repeats_held_back, 2);
});

Deno.test('two different crashes in one minute are both sent', async () => {
  const { report, sent } = setup();
  await report({ name: 'internal', error: new TypeError('a') });
  await report({ name: 'internal', error: new RangeError('b') });
  assert.equal(sent.length, 2);
});

Deno.test('a failing, rejecting or slow send is swallowed', async () => {
  for (
    const fetch of [
      () => Promise.reject(new Error('network down')),
      () => Promise.resolve(new Response('rate limited', { status: 429 })),
      () => {
        throw new Error('sync throw');
      },
    ] as FetchLike[]
  ) {
    const report = sentryReporter({ dsn: DSN, fn: 'x', fetch, now: () => 0 })!;
    await report({ name: 'internal', error: new Error('boom') });
  }
  const aborted = sentryReporter({
    dsn: DSN,
    fn: 'x',
    now: () => 0,
    fetch: (_url, init) =>
      new Promise((_resolve, reject) => init.signal!.addEventListener('abort', () => reject(new Error('aborted')))),
  })!;
  const started = Date.now();
  await aborted({ name: 'internal' });
  assert.ok(Date.now() - started < 3000);
});

Deno.test('different routes, codes or statuses in one minute are different errors, all sent', async () => {
  const { report, sent } = setup();
  await report({ name: 'db_error', context: { route: 'stripe', code: '08006' } });
  await report({ name: 'db_error', context: { route: 'stripe', code: '57014' } });
  await report({ name: 'db_error', context: { route: 'meta', code: '08006' } });
  await report({ name: 'brevo_failed', context: { action: 'signup', status: 401 } });
  await report({ name: 'brevo_failed', context: { action: 'signup', status: 502 } });
  assert.equal(sent.length, 5);
});

Deno.test('line fields that can hold personal data are dropped; an SQLSTATE code stays', async () => {
  const { report, events } = setup();
  await report({ name: 'db_error', context: { code: '08006', email: EMAIL, Token: 'x', body: 'hello' } });
  assert.deepEqual(events()[0]!.extra, { code: '08006', repeats_held_back: 0 });
});

Deno.test("the dropped keys are packages/core's SENSITIVE_KEYS without code", async () => {
  const source = await Deno.readTextFile(new URL('../../../packages/core/src/observability/index.ts', import.meta.url));
  const block = /const SENSITIVE_KEYS = new Set\(\[([\s\S]*?)\]\)/.exec(source)?.[1] ?? '';
  const core = [...block.matchAll(/'([^']+)'/g)].map((m) => m[1]!).filter((key) => key !== 'code');
  assert.ok(core.length > 20);
  assert.deepEqual([...SENSITIVE_KEYS].sort(), core.sort());
});

Deno.test("the redaction patterns are packages/core's", async () => {
  const source = await Deno.readTextFile(new URL('../../../packages/core/src/observability/index.ts', import.meta.url));
  const own = await Deno.readTextFile(new URL('./sentry.ts', import.meta.url));
  const patterns = (text: string) =>
    /const PATTERNS: \[RegExp, string\]\[\] = \[([\s\S]*?)\n\];/.exec(text)?.[1]?.trim();
  assert.ok(patterns(own));
  assert.equal(patterns(own), patterns(source));
});
