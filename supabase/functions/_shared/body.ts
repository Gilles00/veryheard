// Reads a request body as raw bytes and stops as soon as it passes `limit` bytes, so an oversized body is never held.
// Signatures are checked on these exact bytes, so nothing decodes or normalises them first.

import { concatBytes } from './crypto.ts';

export const ONE_MEGABYTE = 1_048_576;

export type BodyResult = { ok: true; bytes: Uint8Array } | { ok: false; reason: 'too_large' | 'unreadable' };

export async function readBodyLimited(req: Request, limit: number = ONE_MEGABYTE): Promise<BodyResult> {
  const declared = req.headers.get('content-length');
  if (declared !== null) {
    if (!/^\d{1,16}$/.test(declared.trim())) return { ok: false, reason: 'unreadable' };
    if (Number(declared.trim()) > limit) return { ok: false, reason: 'too_large' };
  }
  if (req.body === null) return { ok: true, bytes: new Uint8Array(0) };

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) {
        await reader.cancel().catch(() => {});
        return { ok: false, reason: 'too_large' };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, reason: 'unreadable' };
  }

  return { ok: true, bytes: concatBytes(...chunks) };
}
