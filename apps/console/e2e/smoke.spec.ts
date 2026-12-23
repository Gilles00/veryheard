// Smoke set (browser-tests.md). Every console page but `/sign-in` needs a platform role (D-221), so a browser without a
// session lands on `/sign-in`, which is Next's built-in 404 until M1 builds it; the placeholder (Figma 557:43528) is
// reachable only with a platform role.
import { expect, test } from '@playwright/test';

test('a visitor without a session is sent to sign in, and the page throws no error @smoke', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  const response = await page.goto('/');
  expect(new URL(page.url()).pathname).toBe('/sign-in');
  expect(response?.status()).toBe(404);
  await expect(page.getByText('Veryheard console')).toHaveCount(0);
  expect(errors).toEqual([]);
});
