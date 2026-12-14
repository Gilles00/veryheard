// A stand-in for Supabase Auth in unit tests (no network). It signs tokens with one ES256 key and serves that key as
// the project's JWKS; `/user` accepts only unexpired tokens that key signed; refreshing a session always fails.
export const SUPABASE_URL = 'https://testref.supabase.co';
export const PUBLISHABLE_KEY = 'sb_publishable_test';
/** The cookie name `@supabase/ssr` derives from the project URL. */
export const STORAGE_KEY = 'sb-testref-auth-token';

type Claims = Record<string, unknown>;
type Header = Record<string, unknown>;

const ES256 = { name: 'ECDSA', hash: 'SHA-256' } as const;
const b64url = (data: Uint8Array | string): string => Buffer.from(data).toString('base64url');
const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const newKeyPair = () => crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);

async function signJwt(key: CryptoKey, claims: Claims, header: Header): Promise<string> {
  const input = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(claims))}`;
  const signature = await crypto.subtle.sign(ES256, key, new TextEncoder().encode(input));
  return `${input}.${b64url(new Uint8Array(signature))}`;
}

export interface Session {
  access_token: string;
  refresh_token: string;
  token_type: 'bearer';
  expires_in: number;
  expires_at: number;
  user: Claims;
}

export interface FakeAuth {
  /** Pass as the Supabase client's `global.fetch`. */
  fetch: typeof fetch;
  /** Claims for a signed-in user, valid for 15 minutes from now, with `overrides` applied. */
  claims(overrides?: Claims): Claims;
  /** A token signed by the project's key (or by `otherKey`) with the given header fields. */
  token(claims: Claims, options?: { otherKey?: boolean; header?: Header }): Promise<string>;
  /** A session around `accessToken`; `expiresAt` defaults to the token's `exp`. */
  session(accessToken: string, expiresAt?: number): Session;
  /** Stops serving the JWKS (as if Auth were unreachable). */
  jwksDown(): void;
  /** From now on a refresh succeeds and returns a new session; `refreshes` counts them. */
  allowRefresh(): void;
  readonly refreshes: number;
  /** How often the JWKS was requested. */
  readonly jwksRequests: number;
}

const now = (): number => Math.floor(Date.now() / 1000);
const USER_ID = '6f1c2b0e-9d4a-4c7e-8f3b-2a5d7e9c1b40';

export async function fakeAuth(): Promise<FakeAuth> {
  const project = await newKeyPair();
  const other = await newKeyPair();
  // auth-js caches the JWKS per project for 10 minutes, across clients. A key id of its own per fake server keeps one
  // test from verifying against a key an earlier test left in that cache.
  const kid = `test-key-${crypto.randomUUID()}`;
  const jwk = { ...(await crypto.subtle.exportKey('jwk', project.publicKey)), kid, alg: 'ES256', use: 'sig' };
  let serveJwks = true;
  let jwksRequests = 0;
  let refreshable = false;
  let refreshes = 0;

  const claims = (overrides: Claims = {}): Claims => ({
    sub: USER_ID,
    aud: 'authenticated',
    role: 'authenticated',
    iss: `${SUPABASE_URL}/auth/v1`,
    iat: now(),
    exp: now() + 900,
    session_id: 'a3e1f0c2-7b5d-4e9a-9c1f-0d2b4c6e8a10',
    aal: 'aal1',
    is_anonymous: false,
    ...overrides,
  });
  const token = (body: Claims, options: { otherKey?: boolean; header?: Header } = {}): Promise<string> =>
    signJwt(options.otherKey ? other.privateKey : project.privateKey, body, {
      alg: 'ES256',
      typ: 'JWT',
      kid,
      ...options.header,
    });
  const session = (accessToken: string, expiresAt?: number): Session => {
    const payload = accessToken.split('.')[1] ?? '';
    const { exp } = JSON.parse(Buffer.from(payload, 'base64url').toString() || '{}') as { exp?: number };
    const expires_at = expiresAt ?? exp ?? now() + 900;
    return {
      access_token: accessToken,
      refresh_token: 'refresh-token-test',
      token_type: 'bearer',
      expires_in: expires_at - now(),
      expires_at,
      user: { id: USER_ID, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} },
    };
  };

  async function issuedByProject(token: string): Promise<boolean> {
    const [header = '', payload = '', signature = ''] = token.split('.');
    const valid = await crypto.subtle.verify(
      ES256,
      project.publicKey,
      Buffer.from(signature, 'base64url'),
      new TextEncoder().encode(`${header}.${payload}`),
    );
    const { exp } = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { exp?: number };
    return valid && typeof exp === 'number' && exp > now();
  }

  const fetchStub = async (input: Parameters<typeof fetch>[0], init?: RequestInit): Promise<Response> => {
    const request = new Request(input, init);
    const path = new URL(request.url).pathname;
    if (path === '/auth/v1/.well-known/jwks.json') {
      jwksRequests += 1;
      return serveJwks ? json(200, { keys: [jwk] }) : json(503, { message: 'unavailable' });
    }
    if (path === '/auth/v1/user') {
      const token = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
      const ok = await issuedByProject(token).catch(() => false);
      return ok
        ? json(200, { id: USER_ID, aud: 'authenticated', role: 'authenticated' })
        : json(401, { code: 'bad_jwt' });
    }
    if (path === '/auth/v1/token') {
      if (!refreshable) return json(400, { error: 'invalid_grant', error_description: 'Invalid Refresh Token' });
      refreshes += 1;
      return json(200, { ...session(await token(claims())), refresh_token: `refresh-token-${String(refreshes)}` });
    }
    return json(404, {});
  };

  return {
    fetch: fetchStub,
    claims,
    token,
    session,
    jwksDown: () => {
      serveJwks = false;
    },
    allowRefresh: () => {
      refreshable = true;
    },
    get jwksRequests() {
      return jwksRequests;
    },
    get refreshes() {
      return refreshes;
    },
  };
}

/** The cookie `@supabase/ssr` writes for a session (its default `base64url` encoding, one chunk). */
export function sessionCookie(session: Session): { name: string; value: string } {
  return { name: STORAGE_KEY, value: `base64-${b64url(JSON.stringify(session))}` };
}

/** Reads the session back out of a cookie value written by `@supabase/ssr`. */
export function decodeSessionCookie(value: string): Session {
  return JSON.parse(Buffer.from(value.replace(/^base64-/, ''), 'base64url').toString()) as Session;
}
