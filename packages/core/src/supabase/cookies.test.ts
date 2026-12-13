// Session cookies stay out of page scripts (D-129, D-221): HttpOnly, Secure, SameSite per app, console Strict.
import { describe, expect, it } from 'vitest';

import {
  decodeSessionCookie,
  fakeAuth,
  PUBLISHABLE_KEY,
  sessionCookie,
  STORAGE_KEY,
  SUPABASE_URL,
  type FakeAuth,
} from './fake-auth.ts';
import { createSessionClient, refreshSession, sessionCookieOptions, type WebApp } from './index.ts';

const sameSite: Record<WebApp, 'lax' | 'strict'> = { customer: 'lax', workspace: 'lax', console: 'strict' };
const apps = Object.keys(sameSite) as WebApp[];

describe('sessionCookieOptions', () => {
  it.each(apps)('%s: HttpOnly, Secure, its SameSite, whole site', (app) => {
    expect(sessionCookieOptions(app)).toEqual({ path: '/', httpOnly: true, secure: true, sameSite: sameSite[app] });
  });
});

describe('createSessionClient', () => {
  it.each(apps)('%s writes the session only to HttpOnly, Secure cookies', async (app) => {
    const auth = await fakeAuth();
    const written: { name: string; value: string; options: Record<string, unknown> }[] = [];
    const supabase = createSessionClient({
      app,
      url: SUPABASE_URL,
      publishableKey: PUBLISHABLE_KEY,
      fetch: auth.fetch,
      cookies: { getAll: () => [], setAll: (cookies) => void written.push(...cookies) },
    });
    const session = auth.session(await auth.token(auth.claims()));

    const { error } = await supabase.auth.setSession(session);

    expect(error).toBeNull();
    expect(written.length).toBeGreaterThan(0);
    for (const cookie of written) {
      expect(cookie.options).toMatchObject({ path: '/', httpOnly: true, secure: true, sameSite: sameSite[app] });
    }
    // The format the tests' `sessionCookie` writes is the library's own.
    const stored = written.find((cookie) => cookie.name === STORAGE_KEY);
    expect(stored && decodeSessionCookie(stored.value).access_token).toBe(session.access_token);
  });
});

// proxy.ts runs this on every request before anything renders (D-221).
describe('refreshSession', () => {
  const now = (): number => Math.floor(Date.now() / 1000);

  async function refresh(auth: FakeAuth, cookies: { name: string; value: string }[], app: WebApp = 'workspace') {
    const request = new Map(cookies.map(({ name, value }) => [name, value]));
    const result = await refreshSession({
      app,
      url: SUPABASE_URL,
      publishableKey: PUBLISHABLE_KEY,
      fetch: auth.fetch,
      request: {
        getAll: () => [...request].map(([name, value]) => ({ name, value })),
        set: (name: string, value: string) => request.set(name, value),
      },
    });
    return { ...result, request };
  }

  it('leaves a request without a session alone', async () => {
    const result = await refresh(await fakeAuth(), []);
    expect(result.cookies).toEqual([]);
    expect(result.request.size).toBe(0);
  });

  it('leaves a valid session alone', async () => {
    const auth = await fakeAuth();
    const result = await refresh(auth, [sessionCookie(auth.session(await auth.token(auth.claims())))]);
    expect(result.cookies).toEqual([]);
    expect(auth.refreshes).toBe(0);
  });

  it.each(apps)('%s: refreshes an expired session into the request and HttpOnly response cookies', async (app) => {
    const auth = await fakeAuth();
    auth.allowRefresh();
    const expired = await auth.token(auth.claims({ exp: now() - 60 }));

    const result = await refresh(auth, [sessionCookie(auth.session(expired))], app);

    expect(auth.refreshes).toBe(1);
    const fresh = decodeSessionCookie(result.request.get(STORAGE_KEY) ?? '');
    expect(fresh.access_token).not.toBe(expired);
    expect(result.cookies.length).toBeGreaterThan(0);
    for (const cookie of result.cookies) {
      expect(cookie.options).toMatchObject({ httpOnly: true, secure: true, sameSite: sameSite[app] });
    }
    // A response that sets session cookies must not be cached.
    expect(result.headers['Cache-Control']).toMatch(/no-store/);
  });

  it('ends a session that cannot be refreshed, with HttpOnly removal cookies', async () => {
    const auth = await fakeAuth();
    const expired = await auth.token(auth.claims({ exp: now() - 60 }));
    const result = await refresh(auth, [sessionCookie(auth.session(expired))]);
    expect(result.cookies.length).toBeGreaterThan(0);
    for (const cookie of result.cookies) {
      expect(cookie.value).toBe('');
      expect(cookie.options).toMatchObject({ httpOnly: true, secure: true });
    }
  });

  it('never throws on a malformed or forged session', async () => {
    const auth = await fakeAuth();
    const none = await auth.token(auth.claims(), { header: { alg: 'none' }, otherKey: true });
    for (const cookies of [
      [sessionCookie(auth.session(none))],
      [{ name: STORAGE_KEY, value: 'base64-bm90IGpzb24' }],
      [{ name: STORAGE_KEY, value: '%%%' }],
    ]) {
      await expect(refresh(auth, cookies)).resolves.toBeDefined();
    }
  });
});
