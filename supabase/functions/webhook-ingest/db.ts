// The one database call webhook-ingest makes, as the login role veryheard_ingest (D-231) through the transaction
// pooler. Bind parameters only; the values are typed `text` and cast in SQL, so the client never serialises JSON.

import postgres from 'postgres';
import type { IngestDb } from './handler.ts';

export function createIngestDb(url: string): IngestDb {
  const sql = postgres(url, {
    prepare: false, // the transaction pooler cannot keep named statements
    max: 2,
    ssl: 'require',
    connect_timeout: 2,
    query_timeout: 2, // the role's statement_timeout is also 2 s; this covers a network that goes silent
    idle_timeout: 20,
    onnotice: () => {}, // notices can quote values; nothing reaches the logs
  });
  return {
    async ingest(provider, eventId, body) {
      const rows = await sql`
        select private.ingest_provider_event(${provider}::text, ${eventId}::text, (${body}::text)::jsonb) as stored
      `;
      return rows[0]?.stored === true;
    },
  };
}
