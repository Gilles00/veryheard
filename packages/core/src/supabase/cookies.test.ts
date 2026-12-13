// Session cookies stay out of page scripts (D-129, D-221): HttpOnly, Secure, SameSite per app, console Strict.
import { describe, expect, it } from 'vitest';

import { decodeSessionCookie, fakeAuth, PUBLISHABLE_KEY, STORAGE_KEY, SUPABASE_URL } from './fake-auth.ts';
import { createSessionClient, sessionCookieOptions, type WebApp } from './index.ts';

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
