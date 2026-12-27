// Signature checks on the raw body, one per provider (docs/contracts/http/internal.md › webhook-ingest responses).
// A verifier never throws on bad input and never says why a signature failed beyond a fixed reason code.

import { concatBytes, hexToBytes, hmacSha256, timingSafeEqual, utf8 } from '../_shared/crypto.ts';

export type FailReason = 'secret_unset' | 'missing_header' | 'malformed_header' | 'stale_timestamp' | 'bad_signature';
export type Verdict = { ok: true } | { ok: false; reason: FailReason };
export type Verifier = (headers: Headers, body: Uint8Array, nowSeconds: number) => Promise<Verdict>;

export const STRIPE_TOLERANCE_SECONDS = 300;
const MAX_HEADER_LENGTH = 2048;
const MAX_STRIPE_SIGNATURES = 8;
const SHA256_HEX = /^[0-9a-fA-F]{64}$/;

function fail(reason: FailReason): Verdict {
  return { ok: false, reason };
}

// `Stripe-Signature: t=<unix>,v1=<hex>[,v1=<hex>…]`, HMAC-SHA-256 over `t + "." + body`. Stripe sends several `v1`
// while a secret is being rolled; any one may match. Other schemes (`v0`) are ignored.
export function stripeVerifier(secret: string | undefined): Verifier {
  return async (headers, body, nowSeconds) => {
    if (!secret) return fail('secret_unset');
    const header = headers.get('stripe-signature');
    if (header === null) return fail('missing_header');
    if (header.length > MAX_HEADER_LENGTH) return fail('malformed_header');

    let timestamp: string | null = null;
    const signatures: Uint8Array[] = [];
    for (const part of header.split(',')) {
      const eq = part.indexOf('=');
      if (eq < 0) return fail('malformed_header');
      const key = part.slice(0, eq).trim();
      const value = part.slice(eq + 1).trim();
      if (key === 't') {
        if (timestamp !== null || !/^\d{1,12}$/.test(value)) return fail('malformed_header');
        timestamp = value;
      } else if (key === 'v1') {
        if (!SHA256_HEX.test(value) || signatures.length >= MAX_STRIPE_SIGNATURES) return fail('malformed_header');
        signatures.push(hexToBytes(value)!);
      }
    }
    if (timestamp === null || signatures.length === 0) return fail('malformed_header');

    const expected = await hmacSha256(secret, concatBytes(utf8(`${timestamp}.`), body));
    let matched = false;
    for (const signature of signatures) matched = timingSafeEqual(signature, expected) || matched;
    if (!matched) return fail('bad_signature');
    if (Math.abs(nowSeconds - Number(timestamp)) > STRIPE_TOLERANCE_SECONDS) return fail('stale_timestamp');
    return { ok: true };
  };
}

// `X-Hub-Signature-256: sha256=<hex>`, HMAC-SHA-256 of the body with the app secret.
export function metaVerifier(secret: string | undefined): Verifier {
  return async (headers, body) => {
    if (!secret) return fail('secret_unset');
    const header = headers.get('x-hub-signature-256');
    if (header === null) return fail('missing_header');
    const value = header.trim();
    if (!value.startsWith('sha256=') || !SHA256_HEX.test(value.slice(7))) return fail('malformed_header');
    const expected = await hmacSha256(secret, body);
    return timingSafeEqual(hexToBytes(value.slice(7))!, expected) ? { ok: true } : fail('bad_signature');
  };
}
