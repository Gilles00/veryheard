// The edge functions' Sentry sender (D-233): one scrubbed event envelope posted to the DSN's US ingest host, with no
// Sentry SDK. It redacts like packages/core/src/observability and the API's logging.py (D-207): an exception keeps its
// type, its message's first line (redacted) and its stack frames, never variables, request data or user details.
// Each event name sends at most one event a minute; the next says how many were held back (D-209). Sending never
// throws and never takes more than 2 s.

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;
export type Context = Record<string, string | number>;

export interface SentryOptions {
  dsn: string | undefined; // SENTRY_DSN_FUNCTIONS; unset or not a US DSN = off
  fn: string; // the function's name, sent as a tag
  release?: string; // the deployed Git SHA (SENTRY_RELEASE)
  environment?: string; // SENTRY_ENVIRONMENT
  fetch: FetchLike;
  now: () => number; // unix seconds
}

export interface Capture {
  name: string; // the event name (a log line's `event`): fixed vocabulary
  error?: unknown; // a caught exception, for its type, redacted message and stack
  context?: Context; // the log line's other fields
}

export type Reporter = (capture: Capture) => Promise<void>;

// As SENTRY_DSN in packages/core: `https://<public key>@o<org id>.ingest.us.sentry.io/<project id>` (D-182).
const SENTRY_DSN = /^https:\/\/([0-9a-f]{32})@(o\d+\.ingest\.us\.sentry\.io)\/(\d+)$/;

export function parseDsn(dsn: string | undefined): { url: string; key: string } | null {
  const match = dsn ? SENTRY_DSN.exec(dsn) : null;
  return match ? { url: `https://${match[2]}/api/${match[3]}/envelope/`, key: match[1]! } : null;
}

// packages/core's patterns, plus the credentials in a connection string (`postgres://user:password@host`).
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

// Cuts at a whitespace boundary, so a cut never leaves part of an address or token for the patterns to miss.
function cut(text: string, max: number): string {
  return text.length <= max ? text : text.slice(0, max).replace(/\S*$/, '') + '…';
}

/** An exception's message for Sentry: first line only (Postgres DETAIL lines quote values), redacted, short. */
export function exceptionMessage(error: unknown): string {
  if (!(error instanceof Error)) return '';
  const first = error.message.split('\n', 1)[0] ?? '';
  return cut(redact(cut(first, 8192)), 500);
}

function errorType(error: unknown): string {
  if (!(error instanceof Error)) return 'NonError';
  return /^[A-Za-z0-9_$.]{1,64}$/.test(error.name) ? error.name : 'Error';
}

interface Frame {
  function?: string;
  filename: string;
  lineno: number;
  colno: number;
  in_app: boolean;
}

const STACK_LINE = /^\s*at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?$/;

/** Frames from a V8 stack, oldest first as Sentry expects. In-app files keep their last two path segments. */
export function stackFrames(error: unknown): Frame[] {
  const stack = error instanceof Error && typeof error.stack === 'string' ? error.stack : '';
  const frames: Frame[] = [];
  for (const line of stack.split('\n').slice(1, 51)) {
    const m = STACK_LINE.exec(line);
    if (!m) continue;
    const path = m[2]!.split(/[?#]/, 1)[0]!;
    const inApp = path.startsWith('file://') && !/\/(node_modules|npm)\//.test(path);
    const fn = m[1] && /^[\w$.<> []{1,200}$/.test(m[1]) ? m[1] : undefined;
    frames.push({
      ...(fn ? { function: fn } : {}),
      filename: inApp ? path.split('/').slice(-2).join('/') : redact(path),
      lineno: Number(m[3]),
      colno: Number(m[4]),
      in_app: inApp,
    });
  }
  return frames.reverse();
}

// packages/core's SENSITIVE_KEYS without `code`, which here is an SQLSTATE (a test keeps the two lists in step). A line
// field with one of these names never reaches Sentry, even though today's lines hold fixed vocabulary only (D-208).
export const SENSITIVE_KEYS = new Set([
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

function cleanContext(context: Context): Context {
  const out: Context = {};
  for (const [key, value] of Object.entries(context)) {
    if (!SENSITIVE_KEYS.has(key.toLowerCase())) out[key] = typeof value === 'string' ? redact(value) : value;
  }
  return out;
}

export function buildEvent(o: SentryOptions, capture: Capture, held: number): Record<string, unknown> {
  const event: Record<string, unknown> = {
    event_id: crypto.randomUUID().replaceAll('-', ''),
    timestamp: o.now(),
    platform: 'javascript',
    level: 'error',
    logger: o.fn,
    tags: { function: o.fn, event: capture.name },
    extra: { ...cleanContext(capture.context ?? {}), repeats_held_back: held },
    ...(o.release ? { release: o.release } : {}),
    ...(o.environment ? { environment: o.environment } : {}),
  };
  if (capture.error === undefined) {
    event.message = { formatted: capture.name };
  } else {
    const value = exceptionMessage(capture.error);
    event.exception = {
      values: [{ type: errorType(capture.error), value, stacktrace: { frames: stackFrames(capture.error) } }],
    };
  }
  return event;
}

// The line's fields that name what failed (D-209's "object names"): a different route, action, SQLSTATE or provider
// status is a different error, so one outage cannot hide another.
const KEY_FIELDS = ['route', 'action', 'code', 'status'];

// D-209: an error's key is its name and those fields, plus, for a crash, the exception's type and the innermost frame
// in our code.
function eventKey(capture: Capture): string {
  const fields = KEY_FIELDS.map((field) => capture.context?.[field] ?? '').join(':');
  if (capture.error === undefined) return `${capture.name}:${fields}`;
  const inner = stackFrames(capture.error).findLast((f) => f.in_app);
  return `${capture.name}:${fields}:${errorType(capture.error)}:${inner ? `${inner.filename}:${inner.lineno}` : ''}`;
}

const WINDOW_SECONDS = 60;
const TIMEOUT_MS = 2000;
const MAX_KEYS = 1000;

/** The options every function's entry point uses: its secrets, the real `fetch` and clock. */
export function sentryFromEnv(fn: string): SentryOptions {
  return {
    dsn: Deno.env.get('SENTRY_DSN_FUNCTIONS'),
    fn,
    release: Deno.env.get('SENTRY_RELEASE'),
    environment: Deno.env.get('SENTRY_ENVIRONMENT'),
    fetch: (url, init) => fetch(url, init),
    now: () => Date.now() / 1000,
  };
}

/** A reporter, or `null` when the DSN is unset or not on the US ingest host (Sentry off). */
export function sentryReporter(o: SentryOptions): Reporter | null {
  const target = parseDsn(o.dsn);
  if (target === null) return null;
  const windows = new Map<string, { start: number; held: number }>();

  return async (capture) => {
    try {
      const key = eventKey(capture);
      const t = o.now();
      const window = windows.get(key);
      if (window && t - window.start < WINDOW_SECONDS) {
        window.held++;
        return;
      }
      if (windows.size >= MAX_KEYS) windows.clear(); // keys are fixed vocabulary; this only bounds a surprise
      windows.set(key, { start: t, held: 0 });
      const event = buildEvent(o, capture, window?.held ?? 0);
      const envelope = [
        JSON.stringify({ event_id: event.event_id, sent_at: new Date(t * 1000).toISOString() }),
        JSON.stringify({ type: 'event', content_type: 'application/json' }),
        JSON.stringify(event),
      ].join('\n');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
      try {
        const response = await o.fetch(target.url, {
          method: 'POST',
          headers: {
            'content-type': 'application/x-sentry-envelope',
            'x-sentry-auth': `Sentry sentry_version=7, sentry_key=${target.key}, sentry_client=veryheard-functions/1`,
          },
          body: envelope,
          signal: controller.signal,
        });
        await response.body?.cancel();
      } finally {
        clearTimeout(timer);
      }
    } catch {
      // Sentry being down or slow must never change a function's answer; nothing about the failure is logged either.
    }
  };
}
