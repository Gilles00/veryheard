// Web security baseline (D-129, security-architecture.md §4 › Web apps). The CSP carries a fresh nonce per request and
// is set by each app's `proxy.ts`; the headers that never change are set on every path by `next.config.ts`.

/** Third-party sources a page may switch on (D-129). None is on by default. */
export interface CspOptions {
  /**
   * `next dev` only, never true in a build: React rebuilds server error stacks with `eval`, and the dev server adds
   * `<style>` elements without a nonce, so styles allow inline there (a nonce would make browsers ignore that).
   */
  readonly dev?: boolean;
  /** Cloudflare Turnstile (D-120). */
  readonly turnstile?: boolean;
  /** Stripe.js on billing pages. */
  readonly stripe?: boolean;
  /** Google Maps JavaScript API. */
  readonly maps?: boolean;
  /**
   * The Sentry ingest origin the browser SDK posts errors to (`sentryIngestOrigin` of the DSN, D-182), or `undefined`
   * when Sentry is off. Only a US ingest origin is accepted.
   */
  readonly sentry?: string | undefined;
}

const SENTRY_ORIGIN = /^https:\/\/o\d+\.ingest\.us\.sentry\.io$/;

type Directive =
  | 'default-src'
  | 'script-src'
  | 'style-src'
  | 'img-src'
  | 'font-src'
  | 'connect-src'
  | 'frame-src'
  | 'object-src'
  | 'base-uri'
  | 'form-action'
  | 'frame-ancestors';

// The hosts each provider documents for CSP. The page that switches one on re-checks them against the provider's
// current docs in its own PR. With 'strict-dynamic' modern browsers ignore hosts in script-src (a nonced script loads
// the provider's script); the hosts stay for browsers without CSP 3.
const THIRD_PARTY: Record<'turnstile' | 'stripe' | 'maps', Partial<Record<Directive, readonly string[]>>> = {
  turnstile: {
    'script-src': ['https://challenges.cloudflare.com'],
    'frame-src': ['https://challenges.cloudflare.com'],
  },
  stripe: {
    'script-src': ['https://js.stripe.com'],
    'frame-src': ['https://js.stripe.com', 'https://hooks.stripe.com'],
    'connect-src': ['https://api.stripe.com'],
  },
  maps: {
    'script-src': ['https://maps.googleapis.com'],
    'img-src': ['https://*.googleapis.com', 'https://*.gstatic.com'],
    'connect-src': ['https://maps.googleapis.com'],
  },
};

// Base64 characters only: Next extracts the nonce from the request's CSP header and rejects anything else.
const NONCE = /^[A-Za-z0-9+/]{22}={0,2}$/;

/** A fresh 128-bit nonce, base64. One per request; never reused or stored. */
export function newNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}

/** The Content-Security-Policy value for one response. Throws on a nonce that is not 128-bit base64. */
export function contentSecurityPolicy(nonce: string, options: CspOptions = {}): string {
  if (!NONCE.test(nonce)) throw new Error('CSP nonce must be 128-bit base64');
  const policy: Record<Directive, string[]> = {
    'default-src': ["'self'"],
    'script-src': ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(options.dev ? ["'unsafe-eval'"] : [])],
    'style-src': ["'self'", options.dev ? "'unsafe-inline'" : `'nonce-${nonce}'`],
    // `data:` keeps the empty icon each layout declares until a brand icon exists (M0.6b).
    'img-src': ["'self'", 'data:', 'blob:'],
    'font-src': ["'self'"],
    'connect-src': ["'self'"],
    'frame-src': ["'none'"],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
  };
  for (const name of ['turnstile', 'stripe', 'maps'] as const) {
    if (!options[name]) continue;
    for (const [directive, sources] of Object.entries(THIRD_PARTY[name]) as [Directive, readonly string[]][]) {
      const current = policy[directive].filter((source) => source !== "'none'");
      policy[directive] = [...new Set([...current, ...sources])];
    }
  }
  if (options.sentry !== undefined) {
    if (!SENTRY_ORIGIN.test(options.sentry)) throw new Error('CSP Sentry origin must be a US ingest origin');
    policy['connect-src'].push(options.sentry);
  }
  return Object.entries(policy)
    .map(([directive, sources]) => `${directive} ${sources.join(' ')}`)
    .join('; ');
}

/**
 * The nonce in a Content-Security-Policy value, or `''` when there is none. A page reads it from the request's CSP header
 * (set by `proxy.ts`) and hands it to a client component that loads a third-party script, such as `Turnstile`.
 */
export function nonceOf(policy: string | null | undefined): string {
  const nonce = /'nonce-([^']*)'/.exec(policy ?? '')?.[1] ?? '';
  return NONCE.test(nonce) ? nonce : '';
}

/** Whether `pathname` is one of `paths` or below one (`/claim` covers `/claim/x`, not `/claimed`): the CSP options. */
export function onPaths(pathname: string, paths: readonly string[]): boolean {
  return paths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

/** The headers every response carries, pages and static files alike (D-129). */
export function staticSecurityHeaders(): { key: string; value: string }[] {
  return [
    { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    // Camera and microphone stay off until a page that scans or records needs them (D-129).
    { key: 'Permissions-Policy', value: 'camera=(), microphone=()' },
    // For browsers without CSP `frame-ancestors`; widget pages (allowed on registered domains) will drop both.
    { key: 'X-Frame-Options', value: 'DENY' },
  ];
}

export {
  SECURITY_TXT,
  SECURITY_TXT_EXPIRES,
  SECURITY_TXT_RENEW_DAYS,
  securityTxtDueForRenewal,
  securityTxtResponse,
} from './security-txt.ts';
