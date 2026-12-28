import { describe, expect, it } from 'vitest';

import { redact, scrubBreadcrumb, scrubEvent, sentryIngestOrigin, sentryOptions, stripUrl } from './index.ts';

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
  it('sends errors only, collects nothing personal and scrubs every event', () => {
    const options = sentryOptions(DSN);
    expect(options).not.toHaveProperty('tracesSampleRate');
    expect(options.tracePropagationTargets).toEqual([]);
    expect(options.beforeSend).toBe(scrubEvent);
    expect(options.beforeBreadcrumb).toBe(scrubBreadcrumb);
    expect(options.dataCollection).toMatchObject({
      userInfo: false,
      cookies: false,
      httpBodies: [],
      urlQueryParams: false,
      stackFrameVariables: false,
      httpHeaders: { response: false },
    });
    expect(options.dataCollection.httpHeaders.request.allow).not.toContain('authorization');
    expect(options).not.toHaveProperty('replaysSessionSampleRate');
    expect(options).not.toHaveProperty('enableLogs');
  });
});
