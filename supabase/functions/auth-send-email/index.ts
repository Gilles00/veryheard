// Entry point: wires the hook secret, Brevo, the clock and logs into the handler. Deployed with verify_jwt = false
// (supabase/config.jsonc): Supabase Auth signs the hook and sends no JWT. While BREVO_API_KEY is unset nothing is sent
// and the hook answers 503 (D-183: no cloud environment sends before Gordon has authenticated the domain).

import { brevoSender } from './brevo.ts';
import { createHandler, type LogLine } from './handler.ts';

const apiKey = Deno.env.get('BREVO_API_KEY');

Deno.serve(
  createHandler({
    hookSecret: Deno.env.get('SEND_EMAIL_HOOK_SECRET'),
    sender: apiKey ? brevoSender(apiKey) : null,
    now: () => Math.floor(Date.now() / 1000),
    log: (line: LogLine) => console.log(JSON.stringify(line)),
  }),
);
