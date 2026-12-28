// Every request: the Supabase session is refreshed first (D-221), then a per-request CSP nonce (D-129; Next.js 16
// guide "Content Security Policy"). Next reads the nonce from the request's CSP header and puts it on its own scripts
// and styles; the response carries the same policy. The headers that do not change per request come from
// `next.config.ts`.
import { type NextRequest, NextResponse } from 'next/server';

import { sentryIngestOrigin } from '@veryheard/core/observability';
import { contentSecurityPolicy, newNonce, onPaths } from '@veryheard/core/security';
import { refreshSession } from '@veryheard/core/supabase';

import { env } from './env';

// The pages that render the Turnstile widget (`@veryheard/ui/turnstile`): only these allow Cloudflare's script and frame
// (D-129, D-226). The CSP belongs to the document, so a `next/link` navigation keeps the policy of the page it left:
// links to these pages load a new document (`<a>`). Empty until the first one (M1.10).
const TURNSTILE_PATHS: readonly string[] = [];

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { public: config } = env.parse();
  // Writes refreshed cookies into `request.cookies`, so the headers copied below carry them to server code.
  const session = await refreshSession({
    app: 'workspace',
    url: config.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: config.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    request: request.cookies,
  });

  const policy = contentSecurityPolicy(newNonce(), {
    dev: process.env.NODE_ENV === 'development',
    turnstile: onPaths(request.nextUrl.pathname, TURNSTILE_PATHS),
    sentry: sentryIngestOrigin(config.NEXT_PUBLIC_SENTRY_DSN),
  });
  const headers = new Headers(request.headers);
  headers.set('Content-Security-Policy', policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('Content-Security-Policy', policy);
  for (const { name, value, options } of session.cookies) response.cookies.set(name, value, options);
  for (const [name, value] of Object.entries(session.headers)) response.headers.set(name, value);
  return response;
}

export const config = {
  // Every route but the build's static files (`next.config.ts` gives those the other headers).
  matcher: ['/((?!_next/static|_next/image).*)'],
};
