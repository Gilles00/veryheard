// Entry point: wires the hook secret, Brevo, the clock and logs into the handler. Deployed with verify_jwt = false
// (supabase/config.jsonc): Supabase Auth signs the hook and sends no JWT. While BREVO_API_KEY is unset nothing is sent
// and the hook answers 503 (D-183: no cloud environment sends before Gordon has authenticated the domain). Error lines
// go to Sentry while SENTRY_DSN_FUNCTIONS is set (D-233).

import { jsonLog } from '../_shared/log.ts';
import { sentryFromEnv, sentryReporter } from '../_shared/sentry.ts';
import { brevoSender } from './brevo.ts';
import { createHandler } from './handler.ts';

const apiKey = Deno.env.get('BREVO_API_KEY');

Deno.serve(
  createHandler({
    hookSecret: Deno.env.get('SEND_EMAIL_HOOK_SECRET'),
    sender: apiKey ? brevoSender(apiKey) : null,
    now: () => Math.floor(Date.now() / 1000),
    log: jsonLog(sentryReporter(sentryFromEnv('auth-send-email'))),
  }),
);
