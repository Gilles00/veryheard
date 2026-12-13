// Per-request CSP nonce (D-129; Next.js 16 guide "Content Security Policy"). Next reads the nonce from the request's
// CSP header and puts it on its own scripts and styles; the response carries the same policy. The headers that do not
// change per request come from `next.config.ts`.
import { type NextRequest, NextResponse } from 'next/server';

import { contentSecurityPolicy, newNonce } from '@veryheard/core/security';

export function proxy(request: NextRequest): NextResponse {
  const policy = contentSecurityPolicy(newNonce(), { dev: process.env.NODE_ENV === 'development' });
  const headers = new Headers(request.headers);
  headers.set('Content-Security-Policy', policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('Content-Security-Policy', policy);
  return response;
}

export const config = {
  // Every route but the build's static files (`next.config.ts` gives those the other headers).
  matcher: ['/((?!_next/static|_next/image).*)'],
};
