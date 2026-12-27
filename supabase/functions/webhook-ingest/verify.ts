// Signature checks on the raw body, one per provider (docs/contracts/http/internal.md › webhook-ingest responses).
// A verifier never throws on bad input and never says why a signature failed beyond a fixed reason code.

import { concatBytes, hexToBytes, hmacSha256, secretsEqual, timingSafeEqual, utf8 } from '../_shared/crypto.ts';

type FailReason =
  | 'secret_unset'
  | 'missing_header'
  | 'malformed_header'
  | 'stale_timestamp'
  | 'bad_signature'
  | 'bad_token'
  | 'no_address'
  | 'address_outside';
type Verdict = { ok: true } | { ok: false; reason: FailReason };
export type Verifier = (headers: Headers, body: Uint8Array, nowSeconds: number) => Promise<Verdict>;

const STRIPE_TOLERANCE_SECONDS = 300;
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

// Brevo signs no webhooks (D-183): `/email` takes the bearer token set on the webhook, compared in constant time, and
// only from Brevo's webhook ranges. They moved to 172.246.240.0/20 in July 2025; the older range is kept. A change to
// either is a code change.
const BREVO_RANGES: Array<[number, number]> = [
  [ipv4('172.246.240.0')!, 20],
  [ipv4('1.179.112.0')!, 20],
];

function ipv4(text: string): number | null {
  const parts = text.split('.');
  if (parts.length !== 4 || parts.some((p) => !/^(0|[1-9]\d{0,2})$/.test(p) || Number(p) > 255)) return null;
  return parts.reduce((n, p) => n * 256 + Number(p), 0);
}

// `cf-connecting-ip` is set by the platform's edge; failing that, the last `x-forwarded-for` entry, which the nearest
// proxy appended. The first entry is whatever the sender wrote, so it is never read.
export function callerAddress(headers: Headers): string | null {
  const cf = headers.get('cf-connecting-ip')?.trim();
  if (cf) return cf;
  const last = headers.get('x-forwarded-for')?.split(',').pop()?.trim();
  return last ? last : null;
}

export function inBrevoRanges(address: string): boolean {
  const ip = ipv4(address.startsWith('::ffff:') ? address.slice(7) : address);
  if (ip === null) return false;
  return BREVO_RANGES.some(([base, bits]) => Math.floor(ip / 2 ** (32 - bits)) === Math.floor(base / 2 ** (32 - bits)));
}

export function brevoVerifier(token: string | undefined): Verifier {
  return async (headers) => {
    if (!token) return fail('secret_unset');
    const header = headers.get('authorization');
    if (header === null) return fail('missing_header');
    const match = /^Bearer ([!-~]{1,512})$/i.exec(header.trim());
    if (match === null) return fail('malformed_header');
    if (!(await secretsEqual(match[1], token))) return fail('bad_token');
    const address = callerAddress(headers);
    if (address === null) return fail('no_address');
    return inBrevoRanges(address) ? { ok: true } : fail('address_outside');
  };
}
