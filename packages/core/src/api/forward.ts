// The same-origin `/v1` route of each web app (D-221): browser code calls the app, which verifies the session and calls
// the API as that user, so no page script ever holds a token. Exported through `./server.ts` only (`server-only`);
// tests import it directly.
import type { SessionClient } from '../supabase/index.ts';
import { verifiedAccessToken } from './for-user.ts';

export interface ForwardOptions {
  /** `API_BASE_URL`: the API's origin, with no path (D-216). */
  readonly apiBaseUrl: string;
  /** The request's Supabase session; read only once the request has passed every check. */
  readonly session: () => Promise<{ auth: Pick<SessionClient['auth'], 'getSession' | 'getClaims'> }>;
  /** Replaces `fetch` for the call to the API; tests only. */
  readonly fetch?: typeof fetch;
}

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
// What the browser may tell the API (docs/contracts/http/README.md): never `cookie`, its own `authorization` or an
// address (D-210 brings a signed visitor address in M2).
const REQUEST_HEADERS = ['accept', 'accept-language', 'content-type', 'idempotency-key', 'cf-turnstile-token'];
// What the API may tell the browser: never `set-cookie`, caching or CORS headers, nor `content-encoding` (fetch has
// already decoded the body).
const RESPONSE_HEADERS = ['content-type', 'retry-after', 'ratelimit-policy', 'ratelimit', 'allow', 'x-request-id'];

const TITLES = {
  BAD_REQUEST: 'Bad request',
  FORBIDDEN: 'Not allowed',
  METHOD_NOT_ALLOWED: 'Method not allowed',
  UPSTREAM_UNAVAILABLE: 'Service unavailable',
} as const;

/** The route's own refusals, in the API's problem+json shape (docs/contracts/http/components/errors.yaml). */
function problem(status: number, code: keyof typeof TITLES, headers: Record<string, string> = {}): Response {
  const body = {
    type: `https://api.veryheard.com/problems/${code.toLowerCase().replaceAll('_', '-')}`,
    title: TITLES[code],
    status,
    code,
    request_id: crypto.randomUUID(),
  };
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, 'content-type': 'application/problem+json', 'cache-control': 'no-store' },
  });
}

/** A decoded segment that is a plain name: not empty, `.` or `..`, and holding no separator, `%` or control character. */
function isPlainSegment(encoded: string): boolean {
  let segment: string;
  try {
    segment = decodeURIComponent(encoded);
  } catch {
    return false;
  }
  return segment !== '' && segment !== '.' && segment !== '..' && !/[/\\%\p{Cc}]/u.test(segment);
}

/** `/v1/` and one or more plain segments, read from the path as it arrived (still percent-encoded). */
const isPlainApiPath = (pathname: string): boolean =>
  pathname.startsWith('/v1/') && pathname.slice('/v1/'.length).split('/').every(isPlainSegment);

/** A write comes from a page of this app: its own `Origin`, and `Sec-Fetch-Site: same-origin` when the browser sends it. */
function isSameOrigin(request: Request, origin: string): boolean {
  const site = request.headers.get('sec-fetch-site');
  return request.headers.get('origin') === origin && (site === null || site === 'same-origin');
}

/**
 * Forwards a browser's call to the same `/v1/…` path on the API, as the verified user (or anonymous without one), and
 * returns the API's status, body and listed headers, never cached. Refuses (400, 403, 405) anything else.
 */
export async function forwardToApi(request: Request, options: ForwardOptions): Promise<Response> {
  const url = new URL(request.url);
  if (!METHODS.includes(request.method)) return problem(405, 'METHOD_NOT_ALLOWED', { allow: METHODS.join(', ') });
  if (!isPlainApiPath(url.pathname)) return problem(400, 'BAD_REQUEST');
  // The session cookies are `SameSite=Lax` (D-129): a cross-site write must not carry them to the API (CSRF).
  if (request.method !== 'GET' && !isSameOrigin(request, url.origin)) return problem(403, 'FORBIDDEN');

  const api = new URL(options.apiBaseUrl);
  const target = new URL(`${url.pathname}${url.search}`, api);
  if (target.origin !== api.origin || target.pathname !== url.pathname) return problem(400, 'BAD_REQUEST');

  const headers = new Headers();
  for (const name of REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value !== null) headers.set(name, value);
  }
  const token = await verifiedAccessToken(await options.session());
  if (token) headers.set('authorization', `Bearer ${token}`);

  let answer: Response;
  try {
    const body = request.method === 'GET' ? null : await request.arrayBuffer();
    answer = await (options.fetch ?? fetch)(target, {
      method: request.method,
      headers,
      body: body?.byteLength ? body : null,
      // A redirect would take the token with it; the API never answers with one.
      redirect: 'error',
      cache: 'no-store',
      signal: request.signal,
    });
  } catch {
    return problem(502, 'UPSTREAM_UNAVAILABLE');
  }

  const out = new Headers({ 'cache-control': 'no-store' });
  for (const name of RESPONSE_HEADERS) {
    const value = answer.headers.get(name);
    if (value !== null) out.set(name, value);
  }
  return new Response(answer.body, { status: answer.status, headers: out });
}
