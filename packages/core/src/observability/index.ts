// Scrubbers for Sentry events from the web apps (observability.md §1; D-182, D-207). They mirror the API's
// `veryheard/core/logging.py`: keep the exception (type, message, stack) and ids; drop request bodies, cookies, query
// strings, headers outside a short allow-list, user details and frame variables; redact emails, JWTs, bearer tokens,
// digit runs of six or more and connection-string credentials in every text that is left. URLs also lose their
// fragment, where Supabase can put tokens. Typed structurally so this package does not depend on the Sentry SDK.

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

/** Whether a field with this name may hold personal data or a secret, so a log line or event drops it. */
export function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEYS.has(key.toLowerCase());
}

const HEADER_ALLOW = new Set(['content-type', 'content-length', 'user-agent', 'x-request-id']);

const PATTERNS: [RegExp, string][] = [
  [/\b([a-z][a-z0-9+.-]*:\/\/)[^\s/@]+@/gi, '$1[credentials]@'],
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

/** `beforeSend` and `beforeSendTransaction`: the event with personal data removed (D-207); spans too (D-236). */
export function scrubEvent<T extends object>(event: T): T {
  const e = event as Json;
  if (isObject(e['request'])) e['request'] = cleanRequest(e['request']);
  if (isObject(e['user'])) e['user'] = 'id' in e['user'] ? { id: e['user']['id'] } : {};
  delete e['server_name'];
  cleanFrames(e['exception']);
  const crumbs: unknown = e['breadcrumbs'];
  if (Array.isArray(crumbs)) e['breadcrumbs'] = crumbs.map((c: unknown) => (isObject(c) ? scrubBreadcrumb(c) : c));
  for (const key of [
    'exception',
    'breadcrumbs',
    'logentry',
    'message',
    'extra',
    'contexts',
    'tags',
    'transaction',
    'spans',
  ]) {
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

// Log attributes Sentry may add from its scope; only `user.id` is kept (D-236).
const USER_ATTRIBUTE = /^user\.(?!id$)/;
const LOG_LEVELS = new Set(['warn', 'error', 'fatal', 'critical']);

/** `beforeSendLog`: warnings and errors only, the message redacted, personal attributes dropped (D-236). */
export function scrubLog<T extends { level: string; message: unknown; attributes?: Record<string, unknown> }>(
  log: T,
): T | null {
  if (!LOG_LEVELS.has(log.level)) return null;
  const attributes: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(log.attributes ?? {})) {
    const last = key.toLowerCase().split('.').pop() ?? '';
    if (USER_ATTRIBUTE.test(key) || SENSITIVE_KEYS.has(last)) continue;
    attributes[key] = clean(value);
  }
  return { ...log, message: typeof log.message === 'string' ? redact(log.message) : clean(log.message), attributes };
}

// Element attributes replay masks (its `maskAttributes`; D-236). The recorder serialises attributes as they are, and
// masks only the ones listed here: every attribute that can carry text a person typed or a customer's details.
const MASKED_ATTRIBUTES = [
  'title',
  'alt',
  'placeholder',
  'value',
  'label',
  'aria-label',
  'aria-description',
  'aria-valuetext',
  'aria-placeholder',
  'action',
  'formaction',
  'data-value',
  'data-label',
  'data-title',
];

// Elements replay leaves out entirely (its `block`; D-236). The recorder keeps `href` and `src` as absolute URLs before
// any masking runs, so links that can carry personal data are not recorded: mail, phone, SMS and WhatsApp links
// (matched case-insensitively), and any link with a query string or fragment. Other links carry ids only (D-236).
const BLOCKED_SELECTORS = [
  'a[href^="mailto:" i]',
  'a[href^="tel:" i]',
  'a[href^="sms:" i]',
  'a[href*="wa.me/" i]',
  'a[href*="?"]',
  'a[href*="#"]',
  'area[href*="?"]',
  'iframe',
];

/** Replay's `beforeAddRecordingEvent`: the SDK's own events (navigation, network, breadcrumbs) redacted (D-236). */
export function scrubRecordingEvent<T extends object>(event: T): T {
  return clean(event) as T;
}

/**
 * Options of `replayIntegration` (D-236): recorded only to explain an error, with every piece of text, input and media
 * hidden and no network detail. Only options its constructor reads (`@sentry/replay` 11.28.0); the test lists them.
 */
export function sentryReplayOptions() {
  return {
    maskAllText: true,
    maskAllInputs: true,
    blockAllMedia: true,
    maskAttributes: [...MASKED_ATTRIBUTES],
    block: [...BLOCKED_SELECTORS],
    networkDetailAllowUrls: [] as string[],
    networkCaptureBodies: false,
    networkRequestHeaders: [] as string[],
    networkResponseHeaders: [] as string[],
    beforeAddRecordingEvent: scrubRecordingEvent,
  };
}

/**
 * An integration that strips the query string and fragment from the page URLs of each replay event (D-236). `beforeSend`
 * does not run for replay events, but every integration's `preprocessEvent` does.
 */
export function replayUrlScrubber() {
  return {
    name: 'VeryheardReplayUrls',
    preprocessEvent(event: { type?: string | undefined; urls?: unknown }) {
      if (event.type === 'replay_event' && Array.isArray(event.urls)) {
        event.urls = event.urls.map((url: unknown) => (typeof url === 'string' ? stripUrl(url) : url));
      }
    },
  };
}

/**
 * `Sentry.init` options shared by the browser, server and edge runtimes of every web app (observability.md §1, D-236):
 * errors, traces (10 % in production) and warning and error logs, nothing collected that could hold personal data, and
 * the scrubbers above on every event, transaction, breadcrumb and log. Each Vercel environment that should report sets
 * the DSN; only Production does for now.
 */
export function sentryOptions(dsn: string) {
  const production = process.env.NODE_ENV === 'production';
  return {
    dsn,
    environment: production ? 'production' : 'development',
    tracesSampleRate: production ? 0.1 : 1,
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
    beforeSendTransaction: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
    beforeSendLog: scrubLog,
  };
}

/** Server and edge: no outgoing request carries Sentry's trace headers. */
export function sentryServerOptions(dsn: string) {
  return { ...sentryOptions(dsn), tracePropagationTargets: [] as string[] };
}

/**
 * Browser: trace headers go to the page's own origin only (the SDK's default; the API route forwards an allow-list of
 * headers), and a replay is kept only when an error is captured (D-236).
 */
export function sentryBrowserOptions(dsn: string) {
  return { ...sentryOptions(dsn), replaysSessionSampleRate: 0, replaysOnErrorSampleRate: 1 };
}
