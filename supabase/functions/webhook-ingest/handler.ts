// webhook-ingest router (docs/contracts/http/internal.md › webhook-ingest responses). Everything it needs is injected,
// so the tests run it with a fake database and a fixed clock. It never logs a header value, body, event id, address
// or database message: only the route, an outcome (`event`) and, for a database error, a code.

import { ONE_MEGABYTE, readBodyLimited } from '../_shared/body.ts';
import { bytesToHex, sha256 } from '../_shared/crypto.ts';
import { type Log, type LogLine, rateLimitedLog } from '../_shared/log.ts';
import { brevoVerifier, metaVerifier, stripeVerifier, type Verifier } from './verify.ts';

export interface IngestDb {
  // Calls private.ingest_provider_event; true when stored, false on a replay. `body` is the raw body text, cast to
  // jsonb by Postgres so numbers keep their exact digits.
  ingest(provider: 'stripe' | 'meta', eventId: string, body: string): Promise<boolean>;
}

export type { Log, LogLine };

export interface Deps {
  db: IngestDb | null; // null when INGEST_DATABASE_URL is unset or unusable
  secrets: { stripe?: string; meta?: string; brevoToken?: string };
  now: () => number; // unix seconds
  log: Log;
}

const ROUTE = /^(?:\/functions\/v1)?\/webhook-ingest\/([a-z]+)\/?$/;
const EVENT_ID = /^[!-~]{1,255}$/;
type DbFailure = { status: 400 | 503 | 500; code: string };

const UNAVAILABLE_CLIENT_CODES = new Set([
  'CONNECT_TIMEOUT',
  'CONNECTION_CLOSED',
  'CONNECTION_ENDED',
  'CONNECTION_DESTROYED',
  'QUERY_TIMEOUT',
  'QUEUE_TIMEOUT',
]);

// Reads only `code` and, for P0001, whether the message is the bare VALIDATION_FAILED code: never detail or context.
export function classifyDbError(error: unknown): DbFailure {
  const raw = (error as { code?: unknown } | null)?.code;
  const code = typeof raw === 'string' && /^[A-Z0-9_]{1,40}$/.test(raw) ? raw : 'unknown';
  if (code === 'P0001' && (error as { message?: unknown }).message === 'VALIDATION_FAILED') {
    return { status: 400, code };
  }
  if (/^22[0-9A-Z]{3}$/.test(code)) return { status: 400, code }; // data exception: not valid JSON for jsonb
  if (/^(08|53|57)[0-9A-Z]{3}$/.test(code) || UNAVAILABLE_CLIENT_CODES.has(code) || /^E[A-Z]+$/.test(code)) {
    return { status: 503, code };
  }
  return { status: 500, code };
}

function empty(status: number, headers?: HeadersInit): Response {
  return new Response(null, { status, headers });
}

function parseObject(bytes: Uint8Array): { text: string; value: Record<string, unknown> } | null {
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    const value: unknown = JSON.parse(text);
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return null;
    return { text, value: value as Record<string, unknown> };
  } catch {
    return null;
  }
}

export function createHandler(deps: Deps): (req: Request) => Promise<Response> {
  const limited = rateLimitedLog('webhook-ingest', deps.log, deps.now);
  const note = (route: string, outcome: string, extra: LogLine = {}) =>
    limited(`${route}:${outcome}`, { route, event: outcome, ...extra });
  const verifiers: Record<'stripe' | 'meta', Verifier> = {
    stripe: stripeVerifier(deps.secrets.stripe),
    meta: metaVerifier(deps.secrets.meta),
  };
  const brevo = brevoVerifier(deps.secrets.brevoToken);

  // Checked now so the route is safe from the day Brevo's webhook points at it; it ingests from M6.3.
  async function email(req: Request): Promise<Response> {
    const verdict = await brevo(req.headers, new Uint8Array(0), deps.now());
    if (!verdict.ok) {
      note('email', verdict.reason);
      return empty(401);
    }
    return empty(501);
  }

  async function ingest(route: 'stripe' | 'meta', req: Request): Promise<Response> {
    const body = await readBodyLimited(req, ONE_MEGABYTE);
    if (!body.ok) {
      note(route, body.reason);
      return empty(body.reason === 'too_large' ? 413 : 400);
    }
    const verdict = await verifiers[route](req.headers, body.bytes, deps.now());
    if (!verdict.ok) {
      note(route, verdict.reason);
      return empty(401);
    }
    const parsed = parseObject(body.bytes);
    if (parsed === null) {
      note(route, 'not_json_object');
      return empty(400);
    }
    const eventId = route === 'stripe' ? parsed.value.id : bytesToHex(await sha256(body.bytes));
    if (typeof eventId !== 'string' || !EVENT_ID.test(eventId)) {
      note(route, 'no_event_id');
      return empty(400);
    }
    if (deps.db === null) {
      note(route, 'db_unset');
      return empty(503);
    }
    try {
      await deps.db.ingest(route, eventId, parsed.text);
    } catch (error) {
      const failure = classifyDbError(error);
      // Only the code: the database's message can quote the row (D-207). 400 is the sender's data, not our fault.
      // Keyed by code too, so a second, different database failure in the minute is not held back (D-209).
      limited(`${route}:db_error:${failure.code}`, {
        route,
        event: 'db_error',
        code: failure.code,
        ...(failure.status === 400 ? {} : { level: 'error' }),
      });
      return empty(failure.status);
    }
    return Response.json({ received: true });
  }

  return async (req) => {
    try {
      const route = ROUTE.exec(new URL(req.url).pathname)?.[1];
      if (route !== 'stripe' && route !== 'meta' && route !== 'email' && route !== 'voice' && route !== 'sms') {
        return empty(404);
      }
      if (req.method !== 'POST') return empty(405, { allow: 'POST' });
      if (route === 'stripe' || route === 'meta') return await ingest(route, req);
      if (route === 'email') return await email(req);
      return empty(501); // /voice, /sms: no provider yet
    } catch (error) {
      // Not rate-limited here: Sentry gets one event a minute per kind of crash, so two different ones both reach it
      // (D-209); its message is redacted there and here it is not logged at all.
      deps.log({ logger: 'webhook-ingest', level: 'error', route: 'any', event: 'internal' }, error);
      return empty(500);
    }
  };
}
