import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  redact,
  replayUrlScrubber,
  scrubBreadcrumb,
  scrubEvent,
  scrubLog,
  scrubRecordingEvent,
  sentryBrowserOptions,
  sentryIngestOrigin,
  sentryOptions,
  sentryReplayOptions,
  sentryServerOptions,
  stripUrl,
} from './index.ts';

// A made-up JWT, built at run time so secret scanners do not take it for a real one.
const JWT = ['eyJ' + 'hbGciOiJIUzI1NiJ9', 'eyJzdWIiOiIxMjMifQ', 'c2lnbmF0dXJl'].join('.');

describe('redact (as the API, D-207)', () => {
  it.each([
    ['mail ada@example.com now', 'mail [email] now'],
    [`token ${JWT} end`, 'token [jwt] end'],
    ['Authorization: Bearer abc.def', 'Authorization: Bearer [token]'],
    ['code 123456 sent', 'code [number] sent'],
    ['call +256 700 123 456', 'call [number]'],
    [
      'fetch https://api.veryheard.com/v1/me?code=abc#access_token=xyz failed',
      'fetch https://api.veryheard.com/v1/me failed',
    ],
  ])('%s', (input, output) => {
    expect(redact(input)).toBe(output);
  });

  it('keeps short numbers, ids and plain words', () => {
    expect(redact('HTTP 503 after 12 ms in route cases.detail')).toBe('HTTP 503 after 12 ms in route cases.detail');
    expect(
      redact(`connect postgres://${['app', 'not-a-password'].join(':')}@db.x.supabase.co:6543/postgres failed`),
    ).toBe('connect postgres://[credentials]@db.x.supabase.co:6543/postgres failed');
  });
});

describe('stripUrl', () => {
  it('drops the query string and the fragment', () => {
    expect(stripUrl('https://veryheard.com/auth/callback?code=abc&email=a@b.co#access_token=x')).toBe(
      'https://veryheard.com/auth/callback',
    );
  });
});

describe('scrubEvent', () => {
  const event = () => ({
    message: 'Failed for ada@example.com',
    transaction: '/u/ada@example.com',
    server_name: 'host-1',
    request: {
      method: 'POST',
      url: 'https://work.veryheard.com/cases?q=ada#token=x',
      data: '{"text":"my order is late"}',
      cookies: { 'sb-access-token': JWT },
      query_string: 'email=ada@example.com',
      headers: { Authorization: `Bearer ${JWT}`, Cookie: 'a=b', 'User-Agent': 'Safari', 'Content-Type': 'text/plain' },
    },
    user: { id: 'u-1', email: 'ada@example.com', ip_address: '203.0.113.9', username: 'ada' },
    exception: {
      values: [
        {
          type: 'TypeError',
          value: `bad token ${JWT} for ada@example.com`,
          stacktrace: {
            frames: [
              {
                filename: 'https://veryheard.com/?code=abc',
                abs_path: 'app:///page.js?x=1',
                function: 'submit',
                vars: { email: 'ada@example.com', body: 'secret text' },
              },
            ],
          },
        },
      ],
    },
    breadcrumbs: [
      { category: 'fetch', data: { url: 'https://api.veryheard.com/v1/me?code=1' } },
      { category: 'console', message: 'user ada@example.com', data: { arguments: ['ada@example.com'] } },
    ],
    extra: { email: 'ada@example.com', note: 'phone 0700123456' },
    contexts: { app: { phone: '0700123456', name: 'customer' } },
    tags: { route: 'cases', token: 'x' },
  });

  it('keeps method, path and allowed headers only from the request', () => {
    const out = scrubEvent(event());
    expect(out.request).toEqual({
      method: 'POST',
      url: 'https://work.veryheard.com/cases',
      headers: { 'User-Agent': 'Safari', 'Content-Type': 'text/plain' },
    });
  });

  it('keeps only the user id', () => {
    expect(scrubEvent(event()).user).toEqual({ id: 'u-1' });
    expect(scrubEvent({ user: { email: 'ada@example.com' } }).user).toEqual({});
  });

  it('keeps the exception type and redacted message, drops frame variables and URL queries', () => {
    const value = scrubEvent(event()).exception.values[0];
    expect(value?.type).toBe('TypeError');
    expect(value?.value).toBe('bad token [jwt] for [email]');
    expect(value?.stacktrace.frames[0]).toEqual({
      filename: 'https://veryheard.com/',
      abs_path: 'app:///page.js',
      function: 'submit',
    });
  });

  it('leaves no email, token, long number or body anywhere in the event', () => {
    const text = JSON.stringify(scrubEvent(event()));
    for (const leak of [
      'ada@example.com',
      JWT,
      '0700123456',
      'my order is late',
      'secret text',
      'code=',
      '203.0.113.9',
      'host-1',
    ]) {
      expect(text).not.toContain(leak);
    }
    expect(text).toContain('customer');
  });
});

describe('scrubBreadcrumb', () => {
  it('drops data and redacts the message', () => {
    expect(scrubBreadcrumb({ category: 'console', message: 'hi ada@example.com', data: { url: 'x?code=1' } })).toEqual({
      category: 'console',
      message: 'hi [email]',
    });
  });
});

// A made-up DSN, built at run time so secret scanners do not take it for a real one.
const DSN = `https://${'0'.repeat(32)}@o${'4'.repeat(16)}.ingest.us.sentry.io/${'5'.repeat(16)}`;

describe('sentryIngestOrigin', () => {
  it('gives the US ingest origin of a DSN', () => {
    expect(sentryIngestOrigin(DSN)).toBe(`https://o${'4'.repeat(16)}.ingest.us.sentry.io`);
  });

  it.each([
    undefined,
    '',
    DSN.replace('.us.', '.de.'),
    DSN.replace('https:', 'http:'),
    DSN.replace('sentry.io', 'sentry.io.evil.example'),
    `${DSN}?x=1`,
  ])('gives nothing for %s', (dsn) => {
    expect(sentryIngestOrigin(dsn)).toBeUndefined();
  });
});

describe('sentryOptions', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('collects nothing personal and scrubs every event, transaction, breadcrumb and log', () => {
    const options = sentryOptions(DSN);
    expect(options.beforeSend).toBe(scrubEvent);
    expect(options.beforeSendTransaction).toBe(scrubEvent);
    expect(options.beforeBreadcrumb).toBe(scrubBreadcrumb);
    expect(options.beforeSendLog).toBe(scrubLog);
    expect(options.dataCollection).toMatchObject({
      userInfo: false,
      cookies: false,
      httpBodies: [],
      urlQueryParams: false,
      stackFrameVariables: false,
      httpHeaders: { response: false },
    });
    expect(options.dataCollection.httpHeaders.request.allow).not.toContain('authorization');
  });

  it('samples 10 % of traces in production and every trace in development (D-236)', () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect(sentryOptions(DSN)).toMatchObject({ environment: 'production', tracesSampleRate: 0.1 });
    vi.stubEnv('NODE_ENV', 'development');
    expect(sentryOptions(DSN)).toMatchObject({ environment: 'development', tracesSampleRate: 1 });
  });

  it('propagates no trace headers from the server, and keeps a replay only on an error in the browser', () => {
    expect(sentryServerOptions(DSN).tracePropagationTargets).toEqual([]);
    const browser = sentryBrowserOptions(DSN);
    expect(browser).not.toHaveProperty('tracePropagationTargets');
    expect(browser).toMatchObject({ replaysSessionSampleRate: 0, replaysOnErrorSampleRate: 1 });
    expect(sentryServerOptions(DSN)).not.toHaveProperty('replaysOnErrorSampleRate');
  });
});

describe('scrubEvent on transactions', () => {
  it('redacts span descriptions and drops sensitive span data', () => {
    const out = scrubEvent({
      transaction: '/cases',
      spans: [
        {
          op: 'http.client',
          description: 'GET https://api.veryheard.com/v1/me?email=ada@example.com',
          data: { query: 'x', 'http.method': 'GET' },
        },
      ],
    });
    expect(out.spans[0]).toEqual({
      op: 'http.client',
      description: 'GET https://api.veryheard.com/v1/me',
      data: { 'http.method': 'GET' },
    });
  });
});

describe('scrubLog (D-236)', () => {
  it('drops info and debug lines', () => {
    for (const level of ['trace', 'debug', 'info']) expect(scrubLog({ level, message: 'hello' })).toBeNull();
  });

  it('keeps warnings and errors, redacted, with only the user id and no sensitive attribute', () => {
    const out = scrubLog({
      level: 'error',
      message: 'failed for ada@example.com',
      attributes: {
        'user.id': 'u-1',
        'user.email': 'ada@example.com',
        'user.name': 'Ada',
        'http.query': 'code=1',
        'sentry.release': 'abc',
        note: 'call 0700123456',
      },
    });
    expect(out).toEqual({
      level: 'error',
      message: 'failed for [email]',
      attributes: { 'user.id': 'u-1', 'sentry.release': 'abc', note: 'call [number]' },
    });
  });
});

describe('replay (D-236)', () => {
  it('passes only options the Replay constructor of @sentry/replay 11.28.0 reads', () => {
    // From the constructor's parameter list (build/npm/esm/index.js, `class Replay`). An option outside it is silently
    // ignored, as `maskAttributeFn` was: the review of M0.9d found the attribute masking never ran.
    const accepted = [
      'maskAllText',
      'maskAllInputs',
      'blockAllMedia',
      'maskAttributes',
      'mask',
      'block',
      'networkDetailAllowUrls',
      'networkCaptureBodies',
      'networkRequestHeaders',
      'networkResponseHeaders',
      'beforeAddRecordingEvent',
    ];
    for (const key of Object.keys(sentryReplayOptions())) expect(accepted).toContain(key);
  });

  it('masks all text, inputs and media and records no network detail', () => {
    expect(sentryReplayOptions()).toMatchObject({
      maskAllText: true,
      maskAllInputs: true,
      blockAllMedia: true,
      networkDetailAllowUrls: [],
      networkCaptureBodies: false,
      networkRequestHeaders: [],
      networkResponseHeaders: [],
    });
  });

  it('masks every text-bearing attribute, beyond the SDK default of title, placeholder and aria-label', () => {
    const { maskAttributes } = sentryReplayOptions();
    for (const name of ['title', 'placeholder', 'aria-label', 'aria-description', 'alt', 'value', 'action']) {
      expect(maskAttributes).toContain(name);
    }
  });

  it('leaves out links whose URL can carry personal data, since href is never masked', () => {
    const { block } = sentryReplayOptions();
    for (const selector of [
      'a[href^="mailto:" i]',
      'a[href^="tel:" i]',
      'a[href^="sms:" i]',
      'a[href*="wa.me/" i]',
      'a[href*="?"]',
    ]) {
      expect(block).toContain(selector);
    }
  });

  it('strips query strings and fragments from the page URLs of a replay event only', () => {
    const scrubber = replayUrlScrubber();
    const replay = {
      type: 'replay_event',
      urls: ['https://work.veryheard.com/cases?q=Ada#x', 'https://veryheard.com/'],
    };
    scrubber.preprocessEvent(replay);
    expect(replay.urls).toEqual(['https://work.veryheard.com/cases', 'https://veryheard.com/']);
    const error = { urls: ['https://veryheard.com/?q=1'] };
    scrubber.preprocessEvent(error);
    expect(error.urls).toEqual(['https://veryheard.com/?q=1']);
  });

  it("redacts the SDK's own recording events", () => {
    const event = {
      type: 5,
      timestamp: 1,
      data: {
        tag: 'performanceSpan',
        payload: {
          op: 'navigation.push',
          description: 'https://work.veryheard.com/cases?q=ada@example.com',
          data: { body: 'x' },
        },
      },
    };
    expect(scrubRecordingEvent(event)).toEqual({
      type: 5,
      timestamp: 1,
      data: {
        tag: 'performanceSpan',
        payload: { op: 'navigation.push', description: 'https://work.veryheard.com/cases', data: {} },
      },
    });
  });
});
