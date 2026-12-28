// Entry point: wires secrets, the clock, logs and the database into the router. Deployed with verify_jwt = false
// (supabase/config.jsonc): providers send no Supabase JWT, and each route checks its own provider instead.

import { jsonLog } from '../_shared/log.ts';
import { sentryFromEnv, sentryReporter } from '../_shared/sentry.ts';
import { createIngestDb } from './db.ts';
import { createHandler, type IngestDb } from './handler.ts';

// Error lines go to Sentry while SENTRY_DSN_FUNCTIONS is set (D-233).
const log = jsonLog(sentryReporter(sentryFromEnv('webhook-ingest')));

function database(): IngestDb | null {
  const url = Deno.env.get('INGEST_DATABASE_URL');
  if (!url) return null;
  try {
    return createIngestDb(url);
  } catch {
    // The error could quote the connection string, password included; only the fact is logged.
    log({ logger: 'webhook-ingest', level: 'error', route: 'any', event: 'db_config_invalid' });
    return null;
  }
}

Deno.serve(
  createHandler({
    db: database(),
    secrets: {
      stripe: Deno.env.get('STRIPE_WEBHOOK_SECRET'),
      meta: Deno.env.get('META_APP_SECRET'),
      brevoToken: Deno.env.get('BREVO_WEBHOOK_TOKEN'),
    },
    now: () => Math.floor(Date.now() / 1000),
    log,
  }),
);
