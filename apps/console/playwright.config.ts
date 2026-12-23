// Browser tests (docs/delivery/testing/browser-tests.md, D-142, D-143). Chrome is the installed one; WebKit and
// Firefox run only where `E2E_BROWSERS` asks for them, which is GitHub's runners.
import { defineConfig, type Project } from '@playwright/test';

const origin = 'http://localhost:3002';
// E2E_BROWSERS: comma-separated chrome, webkit, firefox. Default: chrome (the installed Chrome).
const browsers = (process.env.E2E_BROWSERS ?? 'chrome').split(',').map((b) => b.trim());
const phone = { viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const desktop = { viewport: { width: 1440, height: 900 } };

const byBrowser: Record<string, Project[]> = {
  chrome: [
    { name: 'chrome-393', use: { browserName: 'chromium', channel: 'chrome', ...phone } },
    { name: 'chrome-1440', use: { browserName: 'chromium', channel: 'chrome', ...desktop } },
  ],
  // Safari's engine at iPhone and Mac widths (D-143).
  webkit: [
    { name: 'webkit-393', use: { browserName: 'webkit', ...phone } },
    { name: 'webkit-1440', use: { browserName: 'webkit', ...desktop } },
  ],
  firefox: [{ name: 'firefox-1440', use: { browserName: 'firefox', ...desktop } }],
};

export default defineConfig({
  testDir: './e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: origin, trace: 'on-first-retry', screenshot: 'only-on-failure', video: 'off' },
  projects: browsers.flatMap((b) => {
    const projects = byBrowser[b];
    if (!projects) throw new Error(`Unknown browser in E2E_BROWSERS: ${b}`);
    return projects;
  }),
  // Local runs start the dev server; CI runs the built app (`pnpm build` runs first). The API is not called yet, so a
  // local origin satisfies the env check.
  webServer: {
    command: process.env.CI ? 'pnpm start' : 'pnpm dev',
    // Waits for the port, not a URL: `/` redirects to `/sign-in` (D-221), Next's 404 until M1, and Playwright follows
    // redirects when it checks a URL.
    port: Number(new URL(origin).port),
    reuseExistingServer: !process.env.CI,
    // No test signs in yet, so the Supabase values are placeholders nothing calls (D-221).
    env: {
      API_BASE_URL: process.env.API_BASE_URL ?? 'http://127.0.0.1:8000',
      NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:54321',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_e2e',
    },
  },
});
