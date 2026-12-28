// auth-send-email (docs/contracts/http/internal.md › auth-send-email answers, D-232). Supabase Auth's Send Email Hook
// calls it; everything it needs is injected. Answers carry fixed messages only, and logs hold the action type and an
// outcome (`event`): never an address, code, token, user id or Brevo's answer.

import { ONE_MEGABYTE, readBodyLimited } from '../_shared/body.ts';
import { type Log, type LogLine, rateLimitedLog } from '../_shared/log.ts';
import { verifyStandardWebhook } from '../_shared/standard-webhooks.ts';
import type { EmailSender } from './brevo.ts';
import { codeEmails } from './email.ts';

export type { Log, LogLine };

export interface Deps {
  hookSecret: string | undefined; // SEND_EMAIL_HOOK_SECRET
  sender: EmailSender | null; // null while BREVO_API_KEY is unset: nothing is sent
  now: () => number; // unix seconds
  log: Log;
}

function hookError(status: 400 | 401 | 413 | 503, message: string): Response {
  return Response.json({ error: { http_code: status, message } }, { status });
}

export function createHandler(deps: Deps): (req: Request) => Promise<Response> {
  const limited = rateLimitedLog('auth-send-email', deps.log, deps.now);
  const note = (action: string, outcome: string, extra: LogLine = {}) =>
    limited(`${action}:${outcome}`, { action, event: outcome, ...extra });

  async function handle(req: Request): Promise<Response> {
    if (req.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST' } });
    const body = await readBodyLimited(req, ONE_MEGABYTE);
    if (!body.ok) {
      note('unknown', body.reason);
      return body.reason === 'too_large' ? hookError(413, 'Payload too large') : hookError(400, 'Unsupported email');
    }
    const verdict = await verifyStandardWebhook(deps.hookSecret, req.headers, body.bytes, deps.now());
    if (!verdict.ok) {
      note('unknown', verdict.reason);
      return hookError(401, 'Invalid signature');
    }

    let payload: unknown;
    try {
      payload = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body.bytes));
    } catch {
      payload = null;
    }
    const message = codeEmails(payload);
    if (message === null) {
      note('unknown', 'unsupported');
      return hookError(400, 'Unsupported email');
    }
    if (deps.sender === null) {
      note(message.action, 'brevo_unset');
      return hookError(503, 'Email unavailable');
    }
    // In parallel, so an email change's two emails fit Auth's 5 s hook budget.
    const results = await Promise.all(message.emails.map((email) => deps.sender!.send(email)));
    const failed = results.find((result) => !result.ok);
    if (failed !== undefined && !failed.ok) {
      // Keyed by status too, so a key problem (401) does not hide an outage (5xx) in the same minute (D-209).
      limited(`${message.action}:brevo_failed:${failed.status}`, {
        action: message.action,
        event: 'brevo_failed',
        level: 'error',
        status: failed.status,
      });
      return hookError(503, 'Email unavailable');
    }
    deps.log({ logger: 'auth-send-email', level: 'info', action: message.action, event: 'sent' });
    return Response.json({});
  }

  return async (req) => {
    try {
      return await handle(req);
    } catch (error) {
      // As in webhook-ingest: one Sentry event a minute per kind of crash (D-209), its message redacted there.
      deps.log({ logger: 'auth-send-email', level: 'error', action: 'unknown', event: 'internal' }, error);
      return hookError(503, 'Email unavailable');
    }
  };
}
