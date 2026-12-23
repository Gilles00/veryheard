// The API sees a user's token only after that exact token has been verified (D-128, D-221); the helper never reaches
// a client bundle (`server-only`).
import { getMe } from '@veryheard/api-client';
import { describe, expect, it } from 'vitest';

import { fakeAuth, PUBLISHABLE_KEY, sessionCookie, SUPABASE_URL, type FakeAuth } from '../supabase/fake-auth.ts';
import { createSessionClient } from '../supabase/index.ts';
import { apiClientForUser, verifiedApiClient } from './for-user.ts';

type Cookie = { name: string; value: string };

const sessionOf = (auth: FakeAuth, cookies: Cookie[]) =>
  createSessionClient({
    app: 'workspace',
    url: SUPABASE_URL,
    publishableKey: PUBLISHABLE_KEY,
    fetch: auth.fetch,
    cookies: { getAll: () => cookies, setAll: () => undefined },
  });

/** Calls `getMe` as the user held in `cookies` and returns the Authorization header the API received. */
async function authorizationSent(auth: FakeAuth, cookies: Cookie[]): Promise<string | null> {
  const supabase = sessionOf(auth, cookies);
  const seen: (string | null)[] = [];
  const client = await apiClientForUser(supabase, {
    baseUrl: 'https://api.test',
    fetch: (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
      seen.push(new Request(input, init).headers.get('authorization'));
      return Promise.resolve(new Response('{}', { status: 401, headers: { 'content-type': 'application/json' } }));
    },
  });
  await getMe({ client });
  expect(seen).toHaveLength(1);
  return seen[0] ?? null;
}

const now = (): number => Math.floor(Date.now() / 1000);

describe('apiClientForUser', () => {
  it("sends a verified user's token", async () => {
    const auth = await fakeAuth();
    const token = await auth.token(auth.claims());
    expect(await authorizationSent(auth, [sessionCookie(auth.session(token))])).toBe(`Bearer ${token}`);
  });

  it('sends no token without a session, or with a cookie that is not a session', async () => {
    const auth = await fakeAuth();
    expect(await authorizationSent(auth, [])).toBeNull();
    expect(await authorizationSent(auth, [{ name: 'sb-testref-auth-token', value: 'base64-bm90IGpzb24' }])).toBeNull();
  });

  it('sends no token signed by another key', async () => {
    const auth = await fakeAuth();
    const forged = await auth.token(auth.claims(), { otherKey: true });
    expect(await authorizationSent(auth, [sessionCookie(auth.session(forged))])).toBeNull();
  });

  // These take getClaims' other paths: a symmetric algorithm or no key id asks Auth (`/user`), `none` throws.
  it('sends no forged token that claims a symmetric or no algorithm, or no key id', async () => {
    const auth = await fakeAuth();
    for (const header of [{ alg: 'HS256' }, { alg: 'none' }, { kid: undefined }]) {
      const forged = await auth.token(auth.claims(), { header, otherKey: true });
      expect(await authorizationSent(auth, [sessionCookie(auth.session(forged))])).toBeNull();
    }
  });

  it('sends no expired token, even when the session says it is still valid', async () => {
    const auth = await fakeAuth();
    const expired = await auth.token(auth.claims({ exp: now() - 60 }));
    expect(await authorizationSent(auth, [sessionCookie(auth.session(expired, now() + 600))])).toBeNull();
  });

  it('sends no token from an expired session that cannot be refreshed', async () => {
    const auth = await fakeAuth();
    const expired = await auth.token(auth.claims({ exp: now() - 60 }));
    expect(await authorizationSent(auth, [sessionCookie(auth.session(expired))])).toBeNull();
  });

  it('sends no token when the signing keys cannot be fetched', async () => {
    const auth = await fakeAuth();
    auth.jwksDown();
    const token = await auth.token(auth.claims());
    expect(await authorizationSent(auth, [sessionCookie(auth.session(token))])).toBeNull();
    // It failed because the keys could not be fetched, not because of a key left over from another test.
    expect(auth.jwksRequests).toBeGreaterThan(0);
  });

  it('verifies against the signing keys, fetched for this project', async () => {
    const auth = await fakeAuth();
    const token = await auth.token(auth.claims());
    expect(await authorizationSent(auth, [sessionCookie(auth.session(token))])).toBe(`Bearer ${token}`);
    expect(auth.jwksRequests).toBe(1);
  });
});

// The route guards (M0.6f) tell "no verified session" (sign in) apart from "signed in" (ask getMe).
describe('verifiedApiClient', () => {
  it('is null without a session or with a forged, expired or unverifiable token', async () => {
    const auth = await fakeAuth();
    const forged = await auth.token(auth.claims(), { otherKey: true });
    const expired = await auth.token(auth.claims({ exp: now() - 60 }));
    for (const cookies of [[], [sessionCookie(auth.session(forged))], [sessionCookie(auth.session(expired))]]) {
      expect(await verifiedApiClient(sessionOf(auth, cookies), { baseUrl: 'https://api.test' })).toBeNull();
    }
  });

  it("sends a verified user's token", async () => {
    const auth = await fakeAuth();
    const token = await auth.token(auth.claims());
    const seen: (string | null)[] = [];
    const client = await verifiedApiClient(sessionOf(auth, [sessionCookie(auth.session(token))]), {
      baseUrl: 'https://api.test',
      fetch: (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
        seen.push(new Request(input, init).headers.get('authorization'));
        return Promise.resolve(new Response('{}', { status: 401, headers: { 'content-type': 'application/json' } }));
      },
    });
    expect(client).not.toBeNull();
    if (client) await getMe({ client });
    expect(seen).toEqual([`Bearer ${token}`]);
  });
});

describe('@veryheard/core/api/server', () => {
  it('cannot be imported outside a server component', async () => {
    await expect(import('./server.ts')).rejects.toThrow('cannot be imported from a Client Component');
  });
});
