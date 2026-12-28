// Standard Webhooks signature check (https://www.standardwebhooks.com), used by Supabase Auth's hooks. Signed content
// is `webhook-id.webhook-timestamp.body`, HMAC-SHA-256 with the base64-decoded secret; `webhook-signature` holds one or
// more space-separated `v1,<base64>` entries, any of which may match. Never throws on bad input.

import { base64ToBytes, concatBytes, hmacSha256, timingSafeEqual, utf8 } from './crypto.ts';

type FailReason = 'secret_unset' | 'missing_header' | 'malformed_header' | 'stale_timestamp' | 'bad_signature';
type Verdict = { ok: true } | { ok: false; reason: FailReason };

const TOLERANCE_SECONDS = 300;
const MAX_HEADER_LENGTH = 2048;
const MAX_SIGNATURES = 8;

function fail(reason: FailReason): Verdict {
  return { ok: false, reason };
}

// Supabase shows a secret as `v1,whsec_<base64>`; the key is the base64 part. During a rotation the value holds two,
// separated by `|`, and a signature made with either is accepted. An unusable entry makes the whole value unusable.
const MAX_SECRETS = 2;

function secretKeys(secret: string | undefined): Uint8Array[] | null {
  if (!secret) return null;
  const entries = secret.split('|');
  if (entries.length > MAX_SECRETS) return null;
  const keys: Uint8Array[] = [];
  for (const entry of entries) {
    const key = base64ToBytes(entry.trim().replace(/^v1,/, '').replace(/^whsec_/, ''));
    if (key === null || key.byteLength < 16) return null;
    keys.push(key);
  }
  return keys;
}

export async function verifyStandardWebhook(
  secret: string | undefined,
  headers: Headers,
  body: Uint8Array,
  nowSeconds: number,
): Promise<Verdict> {
  const keys = secretKeys(secret);
  if (keys === null) return fail('secret_unset');
  const id = headers.get('webhook-id');
  const timestamp = headers.get('webhook-timestamp');
  const signatureHeader = headers.get('webhook-signature');
  if (id === null || timestamp === null || signatureHeader === null) return fail('missing_header');
  if (!/^[!-~]{1,256}$/.test(id) || !/^\d{1,12}$/.test(timestamp) || signatureHeader.length > MAX_HEADER_LENGTH) {
    return fail('malformed_header');
  }

  const signatures: Uint8Array[] = [];
  for (const entry of signatureHeader.trim().split(/\s+/)) {
    const comma = entry.indexOf(',');
    if (comma < 0) return fail('malformed_header');
    if (entry.slice(0, comma) !== 'v1') continue; // other schemes (v1a: asymmetric) are not ours
    const bytes = base64ToBytes(entry.slice(comma + 1));
    if (bytes === null || bytes.byteLength !== 32 || signatures.length >= MAX_SIGNATURES) {
      return fail('malformed_header');
    }
    signatures.push(bytes);
  }
  if (signatures.length === 0) return fail('malformed_header');

  const content = concatBytes(utf8(`${id}.${timestamp}.`), body);
  let matched = false;
  for (const key of keys) {
    const expected = await hmacSha256(key, content);
    for (const signature of signatures) matched = timingSafeEqual(signature, expected) || matched;
  }
  if (!matched) return fail('bad_signature');
  if (Math.abs(nowSeconds - Number(timestamp)) > TOLERANCE_SECONDS) return fail('stale_timestamp');
  return { ok: true };
}
