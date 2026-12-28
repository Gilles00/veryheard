import assert from 'node:assert/strict';
import { SUPABASE_ROOT_CA } from './supabase-ca.ts';

Deno.test('the embedded CA is byte for byte the one the API pins (D-206)', async () => {
  const apiCopy = await Deno.readTextFile(
    new URL('../../../apps/api/veryheard/certs/supabase-ca.crt', import.meta.url),
  );
  assert.equal(SUPABASE_ROOT_CA, apiCopy);
});
