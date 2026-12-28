import { describe, expect, it } from 'vitest';

import { contentSecurityPolicy, newNonce, nonceOf, onPaths, staticSecurityHeaders } from './index.ts';

function directives(policy: string): Map<string, string[]> {
  return new Map(
    policy.split('; ').map((part) => {
      const [name = '', ...sources] = part.split(' ');
      return [name, sources];
    }),
  );
}

const nonce = newNonce();

describe('newNonce', () => {
  it('is 128 bits of base64 and differs on every call', () => {
    expect(nonce).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(atob(nonce)).toHaveLength(16);
    expect(new Set(Array.from({ length: 100 }, newNonce)).size).toBe(100);
  });
});

describe('contentSecurityPolicy', () => {
  it('sets every D-129 directive', () => {
    const csp = directives(contentSecurityPolicy(nonce));
    expect(csp.get('default-src')).toEqual(["'self'"]);
    expect(csp.get('script-src')).toEqual(["'self'", `'nonce-${nonce}'`, "'strict-dynamic'"]);
    expect(csp.get('frame-ancestors')).toEqual(["'none'"]);
    expect(csp.get('base-uri')).toEqual(["'self'"]);
    expect(csp.get('form-action')).toEqual(["'self'"]);
    expect(csp.get('object-src')).toEqual(["'none'"]);
  });

  it('never allows inline scripts, and eval only in next dev', () => {
    for (const options of [{}, { turnstile: true, stripe: true, maps: true }, { dev: true }]) {
      expect(directives(contentSecurityPolicy(nonce, options)).get('script-src')).not.toContain("'unsafe-inline'");
    }
    // Outside `next dev` nothing inline is allowed, styles included.
    for (const options of [{}, { turnstile: true, stripe: true, maps: true }]) {
      expect(contentSecurityPolicy(nonce, options)).not.toContain('unsafe-inline');
    }
    expect(directives(contentSecurityPolicy(nonce, { dev: true })).get('style-src')).toEqual([
      "'self'",
      "'unsafe-inline'",
    ]);
    expect(contentSecurityPolicy(nonce)).not.toContain('unsafe-eval');
    expect(directives(contentSecurityPolicy(nonce, { dev: true })).get('script-src')).toContain("'unsafe-eval'");
  });

  it('puts the nonce on scripts and styles only, and requires a valid one', () => {
    const policy = contentSecurityPolicy(nonce);
    expect(policy.split(`'nonce-${nonce}'`)).toHaveLength(3);
    expect(directives(policy).get('style-src')).toContain(`'nonce-${nonce}'`);
    for (const bad of ['', 'abc', `${nonce}'; script-src *`, 'a'.repeat(22) + '"']) {
      expect(() => contentSecurityPolicy(bad)).toThrow('CSP nonce');
    }
  });

  it('allows no third-party source unless its option is on', () => {
    const base = contentSecurityPolicy(nonce);
    expect(base).not.toMatch(/https:/);
    expect(directives(base).get('frame-src')).toEqual(["'none'"]);

    const turnstile = directives(contentSecurityPolicy(nonce, { turnstile: true }));
    expect(turnstile.get('script-src')).toContain('https://challenges.cloudflare.com');
    expect(turnstile.get('frame-src')).toEqual(['https://challenges.cloudflare.com']);
    expect([...turnstile.values()].flat()).not.toContain('https://js.stripe.com');

    const stripe = contentSecurityPolicy(nonce, { stripe: true });
    expect(stripe).toContain('https://js.stripe.com');
    expect(stripe).not.toContain('challenges.cloudflare.com');
    expect(stripe).not.toContain('googleapis.com');

    expect(contentSecurityPolicy(nonce, { maps: true })).toContain('https://maps.googleapis.com');
  });

  it('adds the Sentry ingest origin to connect-src only, and only a US one', () => {
    const origin = 'https://o123.ingest.us.sentry.io';
    const policy = directives(contentSecurityPolicy(nonce, { sentry: origin }));
    expect(policy.get('connect-src')).toEqual(["'self'", origin]);
    expect(
      [...policy.entries()].filter(([, sources]) => sources.some((source) => source === origin)).map(([name]) => name),
    ).toEqual(['connect-src']);
    expect(contentSecurityPolicy(nonce, { sentry: undefined })).not.toContain('sentry.io');
    for (const bad of [
      'https://o123.ingest.de.sentry.io',
      'https://evil.example',
      'https://o1.ingest.us.sentry.io/x',
      '*',
    ]) {
      expect(() => contentSecurityPolicy(nonce, { sentry: bad })).toThrow();
    }
  });
});

describe('nonceOf', () => {
  it('reads the nonce of a policy, and gives nothing for a missing or malformed one', () => {
    expect(nonceOf(contentSecurityPolicy(nonce, { turnstile: true }))).toBe(nonce);
    for (const policy of [null, undefined, '', "default-src 'self'", "script-src 'nonce-abc'", "script-src 'nonce-'"]) {
      expect(nonceOf(policy)).toBe('');
    }
  });
});

describe('onPaths', () => {
  it('matches a listed path and the paths below it only', () => {
    const paths = ['/claim', '/sign-in'];
    for (const pathname of ['/claim', '/claim/abc', '/sign-in']) expect(onPaths(pathname, paths)).toBe(true);
    for (const pathname of ['/', '/claimed', '/sign-inx', '/x/claim', '/Claim']) {
      expect(onPaths(pathname, paths)).toBe(false);
    }
    expect(onPaths('/claim', [])).toBe(false);
  });
});

describe('staticSecurityHeaders', () => {
  it('sets HSTS, nosniff, the referrer policy, the permissions policy and frame denial', () => {
    const headers = new Map(staticSecurityHeaders().map(({ key, value }) => [key, value]));
    expect(headers.get('Strict-Transport-Security')).toBe('max-age=63072000; includeSubDomains; preload');
    expect(headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(headers.get('Permissions-Policy')).toMatch(/camera=\(\).*microphone=\(\)/);
    expect(headers.get('X-Frame-Options')).toBe('DENY');
  });
});
