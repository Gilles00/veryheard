// Route guards (D-221) in the running app: without a verified session a guarded route redirects to `/sign-in` before
// anything renders, with no return path until M1; a forged session cookie counts as no session.
import { expect, test } from '@playwright/test';

const GUARDED = '/o/fernway';

const supabaseUrl = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:54321');
const sessionCookieName = `sb-${supabaseUrl.hostname.split('.')[0] ?? ''}-auth-token`;
const encode = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString('base64url');
const session = (header: object): string => {
  const claims = { sub: '6f1c2b0e-9d4a-4c7e-8f3b-2a5d7e9c1b40', role: 'authenticated', aal: 'aal2', exp: 4102444800 };
  const token = `${encode(header)}.${encode(claims)}.${encode('not a signature')}`;
  return `base64-${encode({ access_token: token, refresh_token: 'x', expires_at: 4102444800, token_type: 'bearer' })}`;
};

const visitors: [string, Record<string, string>][] = [
  ['no session', {}],
  ['a session cookie that is not a session', { cookie: `${sessionCookieName}=base64-bm90IGpzb24` }],
  ['a token signed by no key', { cookie: `${sessionCookieName}=${session({ alg: 'none', typ: 'JWT' })}` }],
  ['a token with an unknown key id', { cookie: `${sessionCookieName}=${session({ alg: 'ES256', kid: 'forged' })}` }],
];

for (const [visitor, headers] of visitors) {
  test(`${GUARDED} sends ${visitor} to /sign-in @smoke`, async ({ request }) => {
    const response = await request.get(GUARDED, { headers, maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers()['location']).toBe('/sign-in');
  });
}
