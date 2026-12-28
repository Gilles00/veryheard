// The one database call webhook-ingest makes, as the login role veryheard_ingest (D-231) through the transaction
// pooler. Bind parameters only; the values are typed `text` and cast in SQL, so the client never serialises JSON.

import postgres from 'postgres';
import { SUPABASE_ROOT_CA } from '../_shared/supabase-ca.ts';
import type { IngestDb } from './handler.ts';

// The server's certificate is checked against Supabase's root CA, as the API does (D-206): `ssl: 'require'` would
// encrypt without checking, so anything on the path could pose as the database. This object wins over any `sslmode`
// in the URL; a URL asking for a weaker mode is refused so the secret never suggests otherwise. Errors never quote the
// URL, which holds the password.
export function ingestDbOptions(url: string) {
  let sslmode: string | null;
  try {
    sslmode = new URL(url).searchParams.get('sslmode');
  } catch {
    throw new Error('INGEST_DATABASE_URL is not a URL');
  }
  if (sslmode !== null && sslmode !== 'verify-full') {
    throw new Error('INGEST_DATABASE_URL must not ask for an sslmode other than verify-full (D-206)');
  }
  return {
    ssl: { ca: SUPABASE_ROOT_CA, rejectUnauthorized: true },
    prepare: false, // the transaction pooler cannot keep named statements
    max: 2,
    connect_timeout: 2,
    query_timeout: 2, // the role's statement_timeout is also 2 s; this covers a network that goes silent
    idle_timeout: 20,
    onnotice: () => {}, // notices can quote values; nothing reaches the logs
  };
}

export function createIngestDb(url: string): IngestDb {
  const sql = postgres(url, ingestDbOptions(url));
  return {
    async ingest(provider, eventId, body) {
      const rows = await sql`
        select private.ingest_provider_event(${provider}::text, ${eventId}::text, (${body}::text)::jsonb) as stored
      `;
      return rows[0]?.stored === true;
    },
  };
}
