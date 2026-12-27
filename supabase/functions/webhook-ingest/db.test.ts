import assert from 'node:assert/strict';
import { SUPABASE_ROOT_CA } from '../_shared/supabase-ca.ts';
import { ingestDbOptions } from './db.ts';

const URL_BASE = 'postgresql://veryheard_ingest.ref:p%40ss@aws-1-eu-west-1.pooler.supabase.com:6543/postgres';

Deno.test('the client checks the certificate against the pinned CA and never prepares statements', () => {
  const options = ingestDbOptions(URL_BASE);
  assert.deepEqual(options.ssl, { ca: SUPABASE_ROOT_CA, rejectUnauthorized: true });
  assert.equal(options.prepare, false);
  assert.equal(options.query_timeout, 2);
  assert.equal(ingestDbOptions(`${URL_BASE}?sslmode=verify-full`).ssl.rejectUnauthorized, true);
});

Deno.test('a URL asking for a weaker sslmode is refused without quoting the URL', () => {
  for (const mode of ['require', 'prefer', 'disable', 'verify-ca']) {
    assert.throws(() => ingestDbOptions(`${URL_BASE}?sslmode=${mode}`), (error: Error) => {
      assert.match(error.message, /verify-full/);
      assert.ok(!error.message.includes('p%40ss') && !error.message.includes('pooler'));
      return true;
    });
  }
  assert.throws(() => ingestDbOptions('not a url'), (error: Error) => !error.message.includes('not a url'));
});
