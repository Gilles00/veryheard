// Scrubbers for Sentry events from the web apps (observability.md §1; D-182, D-207). They mirror the API's
// `veryheard/core/logging.py`: keep the exception (type, message, stack) and ids; drop request bodies, cookies, query
// strings, headers outside a short allow-list, user details and frame variables; redact emails, JWTs, bearer tokens
// and digit runs of six or more in every text that is left. URLs also lose their fragment, where Supabase can put
// tokens. Typed structurally so this package does not depend on the Sentry SDK.

type Json = Record<string, unknown>;

// Keys whose values may hold personal data or secrets, wherever they appear (as SENSITIVE_KEYS in the API), minus
// `message`, `data` and `headers`, which Sentry uses for its own structure; `data` and `headers` are handled where
// they occur.
const SENSITIVE_KEYS = new Set([
  'authorization',
  'cookie',
  'cookies',
  'set-cookie',
  'token',
  'access_token',
  'refresh_token',
  'id_token',
  'jwt',
  'password',
  'secret',
  'api_key',
  'apikey',
  'email',
  'phone',
  'body',
  'text',
  'content',
  'prompt',
  'completion',
  'code',
  'otp',
  'claims',
  'query',
  'query_string',
  'card',
  'ip',
  'ip_address',
  'env',
  'vars',
]);

const HEADER_ALLOW = new Set(['content-type', 'content-length', 'user-agent', 'x-request-id']);

const PATTERNS: [RegExp, string][] = [
  [/\b(https?:\/\/[^\s?#"'<>]+)[?#][^\s"'<>]*/g, '$1'],
  [/eyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]*/g, '[jwt]'],
  [/\bbearer\s+\S+/gi, 'Bearer [token]'],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]'],
  [/(?<![\w-])\+?\d(?:[ ().-]?\d){5,}(?![\w-])/g, '[number]'],
];

export function redact(text: string): string {
  return PATTERNS.reduce((out, [pattern, replacement]) => out.replace(pattern, replacement), text);
}

/** A URL without its query string and fragment, then redacted. */
export function stripUrl(url: string): string {
  return redact(url.split(/[?#]/, 1)[0] ?? '');
}

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function clean(value: unknown): unknown {
  if (typeof value === 'string') return redact(value);
  if (Array.isArray(value)) return value.map(clean);
  if (isObject(value)) {
    const out: Json = {};
    for (const [key, item] of Object.entries(value)) {
      if (!SENSITIVE_KEYS.has(key.toLowerCase())) out[key] = clean(item);
    }
    return out;
  }
  return value;
}

function cleanRequest(request: Json): Json {
  const headers = isObject(request['headers']) ? request['headers'] : {};
  return {
    method: typeof request['method'] === 'string' ? request['method'] : undefined,
    url: typeof request['url'] === 'string' ? stripUrl(request['url']) : undefined,
    headers: Object.fromEntries(Object.entries(headers).filter(([name]) => HEADER_ALLOW.has(name.toLowerCase()))),
  };
}

function cleanFrames(exception: unknown): void {
  const values = isObject(exception) && Array.isArray(exception['values']) ? exception['values'] : [];
  for (const value of values) {
    const frames = isObject(value) && isObject(value['stacktrace']) ? value['stacktrace']['frames'] : undefined;
    if (!Array.isArray(frames)) continue;
    for (const frame of frames) {
      if (!isObject(frame)) continue;
      delete frame['vars'];
      for (const key of ['abs_path', 'filename']) {
        if (typeof frame[key] === 'string') frame[key] = stripUrl(frame[key]);
      }
    }
  }
}

/** `beforeSend`: the event with personal data removed (D-207). */
export function scrubEvent<T extends object>(event: T): T {
  const e = event as Json;
  if (isObject(e['request'])) e['request'] = cleanRequest(e['request']);
  if (isObject(e['user'])) e['user'] = 'id' in e['user'] ? { id: e['user']['id'] } : {};
  delete e['server_name'];
  cleanFrames(e['exception']);
  const crumbs: unknown = e['breadcrumbs'];
  if (Array.isArray(crumbs)) e['breadcrumbs'] = crumbs.map((c: unknown) => (isObject(c) ? scrubBreadcrumb(c) : c));
  for (const key of ['exception', 'breadcrumbs', 'logentry', 'message', 'extra', 'contexts', 'tags', 'transaction']) {
    if (key in e) e[key] = clean(e[key]);
  }
  return event;
}

/** `beforeBreadcrumb`: drops `data` (fetch and navigation URLs, console arguments); redacts the rest. */
export function scrubBreadcrumb<T extends object>(crumb: T): T {
  const c = crumb as Json;
  delete c['data'];
  return clean(c) as T;
}

// A DSN on Sentry's US ingest host (D-182): `https://<public key>@o<org id>.ingest.us.sentry.io/<project id>`.
export const SENTRY_DSN = /^https:\/\/[0-9a-f]{32}@(o\d+\.ingest\.us\.sentry\.io)\/\d+$/;

/** The origin events go to (for the CSP's `connect-src`), or `undefined` when the DSN is unset or not a US DSN. */
export function sentryIngestOrigin(dsn: string | undefined): string | undefined {
  const host = dsn ? SENTRY_DSN.exec(dsn)?.[1] : undefined;
  return host ? `https://${host}` : undefined;
}

/**
 * `Sentry.init` options shared by the browser, server and edge runtimes of every web app (observability.md §1): errors
 * only (no tracing, replay or logs), nothing collected that could hold personal data, and the scrubbers above on every
 * event and breadcrumb. Each Vercel environment that should report sets the DSN; only Production does for now.
 */
export function sentryOptions(dsn: string) {
  return {
    dsn,
    environment: process.env.NODE_ENV === 'production' ? 'production' : 'development',
    // No `tracesSampleRate`: tracing stays off, and no request carries Sentry's trace headers.
    tracePropagationTargets: [],
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: { request: { allow: [...HEADER_ALLOW] }, response: false },
      httpBodies: [],
      urlQueryParams: false,
      graphQL: { document: false, variables: false },
      genAI: { inputs: false, outputs: false },
      mcp: { inputs: false, outputs: false },
      databaseQueryData: false,
      queues: false,
      stackFrameVariables: false,
    },
    beforeSend: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
  };
}
