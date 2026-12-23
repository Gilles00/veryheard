// The same-origin `/v1` route (D-221): browser calls reach the API only as the verified user, never with the browser's
// cookies or headers, never from another origin, and never anywhere but the API's `/v1/…` paths.
import { describe, expect, it } from 'vitest';

import { fakeAuth, PUBLISHABLE_KEY, sessionCookie, SUPABASE_URL, type FakeAuth } from '../supabase/fake-auth.ts';
import { createSessionClient } from '../supabase/index.ts';
import { forwardToApi } from './forward.ts';

const APP = 'https://app.test';
const API = 'https://api.test';
const WRITES = ['POST', 'PUT', 'PATCH', 'DELETE'];

type Cookie = { name: string; value: string };

interface Setup {
  auth?: FakeAuth;
  cookies?: Cookie[];
  /** What the API answers; a function that throws means the API cannot be reached. */
  answer?: () => Response;
}

/** Forwards `init` to a stub API and returns what the browser gets, what the API saw, and whether a session was read. */
async function forward(path: string, init: RequestInit = {}, setup: Setup = {}) {
  const seen: Request[] = [];
  let sessionRead = false;
  const response = await forwardToApi(new Request(`${APP}${path}`, init), {
    apiBaseUrl: API,
    session: async () => {
      sessionRead = true;
      const auth = setup.auth ?? (await fakeAuth());
      const cookies = setup.cookies ?? [];
      return createSessionClient({
        app: 'workspace',
        url: SUPABASE_URL,
        publishableKey: PUBLISHABLE_KEY,
        fetch: auth.fetch,
        cookies: { getAll: () => cookies, setAll: () => undefined },
      });
    },
    fetch: (input: Parameters<typeof fetch>[0], requestInit?: RequestInit) => {
      seen.push(new Request(input, requestInit));
      return Promise.resolve(
        setup.answer?.() ?? Response.json({ ok: true }, { headers: { 'content-type': 'application/json' } }),
      );
    },
  });
  return { response, seen, sessionRead };
}

async function expectProblem(response: Response, status: number, code: string): Promise<void> {
  expect(response.status).toBe(status);
  expect(response.headers.get('content-type')).toBe('application/problem+json');
  expect(response.headers.get('cache-control')).toBe('no-store');
  const body = (await response.json()) as Record<string, unknown>;
  expect(body).toMatchObject({ status, code });
  expect(body.type).toMatch(/^https:\/\/api\.veryheard\.com\/problems\//);
  for (const field of ['title', 'request_id']) expect(typeof body[field]).toBe('string');
}

const sameOrigin = { origin: APP, 'sec-fetch-site': 'same-origin' };

describe('forwardToApi: where a call may go', () => {
  it('sends a GET to the same /v1 path and query on the API, uncached', async () => {
    const { response, seen } = await forward('/v1/companies/acme%20co/cases?cursor=a%2Fb&limit=5');
    expect(seen.map((r) => [r.method, r.url, r.redirect])).toEqual([
      ['GET', `${API}/v1/companies/acme%20co/cases?cursor=a%2Fb&limit=5`, 'error'],
    ]);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({ ok: true });
  });

  it.each([
    '/v1',
    '/v1/',
    '/v2/me',
    '/api/v1/me',
    '/v1/../admin',
    '/v1/%2e%2e/admin',
    '/v1/me/%2E',
    '/v1/a%2Fb',
    '/v1/a%2fb',
    '/v1/..%2Fadmin',
    '/v1/a%5Cb',
    '/v1/a%5cb',
    '/v1/a%252Fb',
    '/v1/a%00b',
    '/v1/a%0Ab',
    '/v1/a%ZZ',
    '/v1/a//b',
    '/v1/me/',
  ])('refuses %s, which is not a plain /v1/… path', async (path) => {
    const { response, seen, sessionRead } = await forward(path);
    await expectProblem(response, 400, 'BAD_REQUEST');
    expect(seen).toEqual([]);
    expect(sessionRead).toBe(false);
  });

  it.each(['HEAD', 'OPTIONS', 'PROPFIND'])('refuses %s with 405 and Allow', async (method) => {
    const { response, seen, sessionRead } = await forward('/v1/me', { method, headers: sameOrigin });
    expect(response.headers.get('allow')).toBe('GET, POST, PUT, PATCH, DELETE');
    await expectProblem(response, 405, 'METHOD_NOT_ALLOWED');
    expect(seen).toEqual([]);
    expect(sessionRead).toBe(false);
  });
});

describe('forwardToApi: writes come only from the app itself (CSRF)', () => {
  it.each(WRITES)('forwards a same-origin %s with its body', async (method) => {
    const body = JSON.stringify({ display_name: 'Ada' });
    const { response, seen } = await forward('/v1/me', {
      method,
      body,
      headers: { ...sameOrigin, 'content-type': 'application/json' },
    });
    expect(response.status).toBe(200);
    expect(seen.map((r) => [r.method, r.url])).toEqual([[method, `${API}/v1/me`]]);
    expect(await seen[0]?.text()).toBe(body);
  });

  it('forwards a same-origin write from a browser that sends no Sec-Fetch-Site', async () => {
    const { response, seen } = await forward('/v1/me', { method: 'PATCH', body: '{}', headers: { origin: APP } });
    expect(response.status).toBe(200);
    expect(seen).toHaveLength(1);
  });

  const refused: [string, Record<string, string>][] = [
    ['another origin', { origin: 'https://evil.test', 'sec-fetch-site': 'cross-site' }],
    ['another origin, no Sec-Fetch-Site', { origin: 'https://evil.test' }],
    ['another port', { origin: 'https://app.test:8443' }],
    ['another scheme', { origin: 'http://app.test' }],
    ['a sibling site', { origin: 'https://work.app.test', 'sec-fetch-site': 'same-site' }],
    ['no Origin', {}],
    ['Origin null', { origin: 'null' }],
    ['the right Origin but Sec-Fetch-Site cross-site', { origin: APP, 'sec-fetch-site': 'cross-site' }],
    ['the right Origin but Sec-Fetch-Site same-site', { origin: APP, 'sec-fetch-site': 'same-site' }],
    ['the right Origin but Sec-Fetch-Site none', { origin: APP, 'sec-fetch-site': 'none' }],
  ];
  for (const method of WRITES) {
    it.each(refused)(`refuses a ${method} from %s with 403`, async (_, headers) => {
      const { response, seen, sessionRead } = await forward('/v1/me', { method, body: '{}', headers });
      await expectProblem(response, 403, 'FORBIDDEN');
      expect(seen).toEqual([]);
      expect(sessionRead).toBe(false);
    });
  }

  it('forwards a GET that carries no Origin', async () => {
    const { seen } = await forward('/v1/me');
    expect(seen).toHaveLength(1);
  });
});

describe('forwardToApi: what the API is sent', () => {
  it("sends a verified user's token, never the browser's own Authorization or cookies", async () => {
    const auth = await fakeAuth();
    const token = await auth.token(auth.claims());
    const cookies = [sessionCookie(auth.session(token))];
    const { seen } = await forward(
      '/v1/me',
      {
        headers: {
          authorization: 'Bearer from-the-page',
          cookie: cookies.map((c) => `${c.name}=${c.value}`).join('; '),
        },
      },
      { auth, cookies },
    );
    expect(seen.map((r) => r.headers.get('authorization'))).toEqual([`Bearer ${token}`]);
    expect(seen[0]?.headers.get('cookie')).toBeNull();
  });

  it('sends no token without a verified session, whatever the request carries', async () => {
    const auth = await fakeAuth();
    const forged = await auth.token(auth.claims(), { otherKey: true });
    const expired = await auth.token(auth.claims({ exp: Math.floor(Date.now() / 1000) - 60 }));
    for (const cookies of [[], [sessionCookie(auth.session(forged))], [sessionCookie(auth.session(expired))]]) {
      const { seen } = await forward(
        '/v1/me',
        { headers: { authorization: `Bearer ${forged}`, cookie: 'sb-testref-auth-token=x' } },
        { auth, cookies },
      );
      expect(seen).toHaveLength(1);
      expect(seen[0]?.headers.get('authorization')).toBeNull();
      expect(seen[0]?.headers.get('cookie')).toBeNull();
    }
  });

  it('sends only the listed request headers', async () => {
    const { seen } = await forward('/v1/me/sessions', {
      method: 'POST',
      body: '{}',
      headers: {
        ...sameOrigin,
        accept: 'application/json',
        'accept-language': 'en-GB',
        'content-type': 'application/json',
        'idempotency-key': '0d9d5c7e-2f0c-4a53-9b7e-3c1f5a8e6b21',
        'cf-turnstile-token': 'turnstile-token',
        cookie: 'sb-testref-auth-token=x; other=y',
        referer: `${APP}/o/acme`,
        'user-agent': 'test',
        'x-forwarded-for': '203.0.113.9',
        'x-forwarded-host': 'evil.test',
        'x-request-id': 'chosen-by-the-page',
        'x-supabase-api-version': '2024-01-01',
        apikey: 'sb_publishable_test',
      },
    });
    expect([...(seen[0]?.headers.keys() ?? [])].sort()).toEqual([
      'accept',
      'accept-language',
      'cf-turnstile-token',
      'content-type',
      'idempotency-key',
    ]);
  });
});

describe('forwardToApi: what the browser gets back', () => {
  it('passes the status, the body and only the listed headers, never cached', async () => {
    const problem = { type: 'https://api.test/problems/conflict', title: 'Conflict', status: 409, code: 'CONFLICT' };
    const { response } = await forward('/v1/me', undefined, {
      answer: () =>
        new Response(JSON.stringify(problem), {
          status: 409,
          headers: {
            'content-type': 'application/problem+json',
            'retry-after': '30',
            'ratelimit-policy': '60;w=60',
            ratelimit: 'limit=60, remaining=0, reset=30',
            allow: 'GET',
            'x-request-id': 'req-1',
            'set-cookie': 'session=api; Path=/',
            'content-encoding': 'gzip',
            'cache-control': 'public, max-age=600',
            'access-control-allow-origin': '*',
            'access-control-allow-credentials': 'true',
            location: 'https://evil.test/',
            'x-powered-by': 'something',
          },
        }),
    });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual(problem);
    expect(Object.fromEntries(response.headers)).toEqual({
      'content-type': 'application/problem+json',
      'retry-after': '30',
      'ratelimit-policy': '60;w=60',
      ratelimit: 'limit=60, remaining=0, reset=30',
      allow: 'GET',
      'x-request-id': 'req-1',
      'cache-control': 'no-store',
    });
  });

  it('passes an empty answer as it is', async () => {
    const { response } = await forward(
      '/v1/me/sessions/x',
      { method: 'DELETE', headers: sameOrigin },
      {
        answer: () => new Response(null, { status: 204 }),
      },
    );
    expect(response.status).toBe(204);
    expect(await response.text()).toBe('');
  });

  it('gives 502 UPSTREAM_UNAVAILABLE when the API cannot be reached', async () => {
    const { response } = await forward('/v1/me', undefined, {
      answer: () => {
        throw new TypeError('fetch failed');
      },
    });
    await expectProblem(response, 502, 'UPSTREAM_UNAVAILABLE');
  });
});
