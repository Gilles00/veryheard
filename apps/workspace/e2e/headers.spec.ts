// D-129 headers and the per-request CSP nonce (security-testing.md › "CSP blocks inline scripts without nonce").
import { type APIResponse, expect, test } from '@playwright/test';

const nonceOf = (csp: string): string => /'nonce-([^']+)'/.exec(csp)?.[1] ?? '';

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
  const first = await request.get('/');
  const second = await request.get('/');
  expectBaseline(first);
  const csp = first.headers()['content-security-policy'] ?? '';
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/]{22}==' 'strict-dynamic'/);
  expect(csp).not.toContain('unsafe-inline');
  // `next dev` needs eval; the built app (CI runs it) must not allow it.
  if (process.env.CI) expect(csp).not.toContain('unsafe-eval');

  const nonce = nonceOf(csp);
  expect(nonceOf(second.headers()['content-security-policy'] ?? '')).not.toBe(nonce);
  // Next puts the response's nonce on every script it renders.
  const html = await first.text();
  const scripts = html.match(/<script\b[^>]*>/gi) ?? [];
  expect(scripts.length).toBeGreaterThan(0);
  for (const tag of scripts) expect(tag).toContain(`nonce="${nonce}"`);
});

test('static files carry the headers that do not need a nonce @smoke', async ({ request, page }) => {
  await page.goto('/');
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
  const violations = (): Promise<string[]> =>
    page.evaluate(() => (window as unknown as { cspViolations: string[] }).cspViolations);

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(await violations()).toEqual([]);

  // The real response, headers unchanged, with two inline scripts added: one without a nonce, one with the right one.
  await page.route('/', async (route) => {
    const response = await route.fetch();
    const nonce = nonceOf(response.headers()['content-security-policy'] ?? '');
    const body = (await response.text()).replace(
      '</body>',
      `<script>window.injected = true</script><script nonce="${nonce}">window.nonced = true</script></body>`,
    );
    await route.fulfill({ response, body });
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => 'nonced' in window)).toBe(true);
  expect(await page.evaluate(() => 'injected' in window)).toBe(false);
  await expect.poll(violations).toEqual([expect.stringMatching(/^script-src/)]);
});
