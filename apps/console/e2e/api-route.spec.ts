// The same-origin `/v1` route (D-221): pages reach the API only through it, and a write from another origin is refused
// before the API is called. No API listens at `API_BASE_URL` in these runs, so the route answers 502 unless one runs
// locally, which then answers for itself. Every other console page needs a platform role, so the calls
// start from `/sign-in` (Next's 404 page until M1).
import { expect, test } from '@playwright/test';

test('a page reaches the API through /v1; a cross-origin write is refused @smoke', async ({ page, request }) => {
  await page.goto('/sign-in');
  // The browser sends these as a page of this app: Origin and Sec-Fetch-Site: same-origin.
  const answers = await page.evaluate(async () => {
    const calls = [fetch('/v1/health'), fetch('/v1/health', { method: 'POST', body: '{}' })];
    return (await Promise.all(calls)).map((r) => [
      r.status,
      r.headers.get('content-type'),
      r.headers.get('cache-control'),
    ]);
  });
  for (const [status, type, cache] of answers) {
    expect(status).not.toBe(403);
    expect(type).toMatch(/^application\/(problem\+)?json/);
    expect(cache).toContain('no-store');
  }

  const crossOrigin = await request.post('/v1/health', {
    headers: { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' },
    data: {},
  });
  expect(crossOrigin.status()).toBe(403);
  expect(await crossOrigin.json()).toMatchObject({ status: 403, code: 'FORBIDDEN' });
});
