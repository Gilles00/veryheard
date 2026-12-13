# Browser tests (Playwright)

Playwright drives a real browser through the web apps (`apps/customer`, `apps/workspace`, `apps/console`) and the
website widget. It is for screen and journey tests, not unit tests:

| Kind of test | Tool | Runs in |
|---|---|---|
| Unit (functions, hooks, helpers) | Vitest | Node, no browser |
| API | pytest, pytest-django, schemathesis | Python, against the local Supabase stack in CI |
| Database | pgTAP | The local Supabase stack in CI |
| Web screens and journeys | Playwright | The installed Google Chrome; Playwright's WebKit (Safari's engine) on GitHub |
| Core journeys in real Safari | Apple's `safaridriver`, Node's test runner (`real-safari.md`) | Safari on the Mac and in the iPhone Simulator |
| Flutter app | flutter_test (unit, widget, golden), integration_test | Dart VM, simulator or device |

## Browsers (D-142, D-143)

- Tests run in the **Google Chrome that is already installed** (`channel: 'chrome'`): the Chrome on the
  developer's Mac, and the Chrome that GitHub preinstalls on its Ubuntu runners. Playwright downloads no browser
  for this.
- **Never run `playwright install` on a developer machine.** Installing `@playwright/test` downloads no browsers
  (only the Playwright CLI does), and `.claude/settings.json` denies `playwright install` (M0.0).
- Each run starts Chrome with a new, empty, temporary profile. Tests never see your bookmarks, cookies, saved
  passwords or signed-in accounts, and nothing is written to your own Chrome profile.
- If Chrome is missing, install it from `google.com/chrome`, not through Playwright.
- If Playwright browsers were ever downloaded, they are in `~/Library/Caches/ms-playwright`; remove them with
  `pnpm exec playwright uninstall --all`.
- **Safari is required (D-143).** Playwright cannot drive the real Safari app (it needs a patched browser), so
  Safari is covered three ways:
  1. **Every PR**: the smoke set runs in Playwright's WebKit, Safari's engine, at 393 px (iPhone) and 1440 px
     (Mac), on GitHub's Linux runner.
  2. **Nightly**: the full staging journeys run in WebKit on a GitHub macOS runner, the closest to Safari.
  3. **On the Mac**: core journeys in real Safari, on the Mac and in the iPhone Simulator, through Apple's
     built-in `safaridriver`, with nothing to install (`real-safari.md`, D-144).
  4. **Before each production release**: the real-Safari tests pass against staging, and a person checks the
     customer web app in Safari on a real iPhone (`docs/delivery/runbooks/deployments.md` → Release checklist).

  WebKit (about 180 MB) is downloaded only on GitHub's machines. To run WebKit on the Mac anyway, Gordon installs
  it himself (`pnpm exec playwright install webkit`) and runs `E2E_BROWSERS=webkit pnpm e2e`; agents never do.
- **Firefox (DEFAULT)**: the nightly staging journeys also run in Firefox on GitHub's Linux runner.
- Video recording stays off (it needs an extra download). A trace on the first retry and a screenshot on failure
  are enough to debug.
- Chrome updates itself, so runs are not pinned to one Chrome version. When a Chrome update breaks a test, update
  `@playwright/test` (D-124); never pin or downgrade Chrome.

## Configuration

Each web app's `playwright.config.ts` (created in M0.6b) uses these settings. Check every option against the docs
of the installed Playwright version first.

```ts
import { defineConfig, type Project } from '@playwright/test';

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
  use: { trace: 'on-first-retry', screenshot: 'only-on-failure', video: 'off' },
  projects: browsers.flatMap((b) => {
    if (!byBrowser[b]) throw new Error(`Unknown browser in E2E_BROWSERS: ${b}`);
    return byBrowser[b];
  }),
});
```

Firefox has no mobile emulation, so it runs at desktop width only. The apps' configs add `baseURL` and `webServer` on `http://localhost:<port>`: Next's dev server refuses its
live-reload socket to `127.0.0.1`, which it treats as another origin, and that error would fail the console check. Local runs start the app with Playwright's
`webServer` option; the CI smoke set runs against the built app; the nightly run uses the staging URLs in
`E2E_BASE_URLS`.

## Commands

| Command | What it does |
|---|---|
| `pnpm e2e` | All browser tests in the installed Chrome, against the local app and the dev project |
| `pnpm e2e:smoke` | The smoke set (CI `web` job, Chrome and WebKit): page loads, CSP header present, no console errors |
| `pnpm e2e:staging` | Journeys against staging (nightly: Chrome and Firefox on Linux, WebKit on macOS); never production |
| `pnpm exec playwright test --ui` | Step through tests while writing them |
| `pnpm exec playwright show-trace <trace.zip>` | Open the trace of a failed run |

## Writing tests

- Find elements the way a person does: `getByRole`, `getByLabel`, `getByText`. Use `data-testid` only when nothing
  visible identifies the element.
- No fixed waits (`waitForTimeout`); rely on the auto-waiting `expect(...)` assertions.
- Each test creates its own data through the API or the seed users and never depends on another test.
- Test accounts use `@veryheard.test` addresses and `E2E_TEST_PASSWORD`; tests never run against production.
- Every screen test runs an axe accessibility check (`docs/design/foundations/accessibility.md`).
- Browser checks for security (CSP, widget origins) are listed in `security-testing.md`.
