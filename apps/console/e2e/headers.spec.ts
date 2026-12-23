// D-129 headers and the per-request CSP nonce (security-testing.md › "CSP blocks inline scripts without nonce").
import { type APIResponse, expect, test } from '@playwright/test';

const nonceOf = (csp: string): string => /'nonce-([^']+)'/.exec(csp)?.[1] ?? '';

// Every other console page needs a platform role and redirects here without a session (D-221). Until M1 builds sign-in,
// Next's built-in 404 page answers, through the same proxy and headers.
const PAGE = '/sign-in';
const PAGE_STATUS = 404;

function expectBaseline(response: APIResponse): void {
  const headers = response.headers();
  expect(headers['strict-transport-security']).toBe('max-age=63072000; includeSubDomains; preload');
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
  expect(headers['permissions-policy']).toBe('camera=(), microphone=()');
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['x-powered-by']).toBeUndefined();
}

test('pages carry the D-129 headers and a fresh nonce on every request @smoke', async ({ request }) => {
  const first = await request.get(PAGE);
  const second = await request.get(PAGE);
  expectBaseline(first);
  const csp = first.headers()['content-security-policy'] ?? '';
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/]{22}==' 'strict-dynamic'/);
  expect(/script-src [^;]*/.exec(csp)?.[0]).not.toContain('unsafe-inline');
  // `next dev` needs eval and inline styles; the built app (CI runs it) allows neither.
  if (process.env.CI) expect(csp).not.toMatch(/unsafe-eval|unsafe-inline/);

  const nonce = nonceOf(csp);
  expect(nonceOf(second.headers()['content-security-policy'] ?? '')).not.toBe(nonce);
  // Next puts the response's nonce on every script it renders.
  const html = await first.text();
  const scripts = html.match(/<script\b[^>]*>/gi) ?? [];
  expect(scripts.length).toBeGreaterThan(0);
  for (const tag of scripts) expect(tag).toContain(`nonce="${nonce}"`);
});

// proxy.ts refreshes the Supabase session on every request (D-221). No test signs in yet, so these use no real session.
const sessionCookieName = `sb-${new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:54321').hostname.split('.')[0] ?? ''}-auth-token`;
const encode = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString('base64url');

test('the session refresh sets no cookie without a session and survives a broken one @smoke', async ({ request }) => {
  const anonymous = await request.get(PAGE);
  expect(anonymous.status()).toBe(PAGE_STATUS);
  expect(anonymous.headersArray().filter((h) => h.name.toLowerCase() === 'set-cookie')).toEqual([]);

  const forged = `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: 'x', exp: 4102444800 })}.`;
  const broken = [
    'base64-bm90IGpzb24',
    `base64-${encode({ access_token: forged, refresh_token: 'x', expires_at: 4102444800, token_type: 'bearer' })}`,
  ];
  for (const value of broken) {
    const response = await request.get(PAGE, { headers: { cookie: `${sessionCookieName}=${value}` } });
    expect(response.status()).toBe(PAGE_STATUS);
    expect(nonceOf(response.headers()['content-security-policy'] ?? '')).not.toBe('');
    // Whatever the refresh writes back stays out of page scripts.
    for (const { name, value: cookie } of response.headersArray()) {
      if (name.toLowerCase() === 'set-cookie') expect(cookie).toMatch(/HttpOnly/i);
    }
  }
});

test('static files carry the headers that do not need a nonce @smoke', async ({ request, page }) => {
  await page.goto(PAGE);
  const src = await page.locator('script[src^="/_next/static/"]').first().getAttribute('src');
  expect(src).toBeTruthy();
  expectBaseline(await request.get(src ?? ''));
});

test('an inline script without the nonce is blocked; the app shows no CSP violation @smoke', async ({ page }) => {
  // Records violations from the first byte; init scripts run outside the page's CSP.
  await page.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { cspViolations: seen });
    document.addEventListener('securitypolicyviolation', (event) => seen.push(event.violatedDirective));
  });
  // Next's built-in 404 page, here until M1 builds sign-in, has inline styles the CSP blocks (D-221; Gordon, 2026-12-23):
  // only script violations count on it. M1.4i's sign-in page restores the full check.
  const violations = async (): Promise<string[]> =>
    (await page.evaluate(() => (window as unknown as { cspViolations: string[] }).cspViolations)).filter((d) =>
      d.startsWith('script-src'),
    );

  await page.goto(PAGE);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(await violations()).toEqual([]);

  // The real response, headers unchanged, with two inline scripts added: one without a nonce, one with the right one.
  await page.route(PAGE, async (route) => {
    const response = await route.fetch();
    const nonce = nonceOf(response.headers()['content-security-policy'] ?? '');
    const body = (await response.text()).replace(
      '</body>',
      `<script>window.injected = true</script><script nonce="${nonce}">window.nonced = true</script></body>`,
    );
    await route.fulfill({ response, body });
  });
  await page.goto(PAGE);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => 'nonced' in window)).toBe(true);
  expect(await page.evaluate(() => 'injected' in window)).toBe(false);
  await expect.poll(violations).toEqual([expect.stringMatching(/^script-src/)]);
});
