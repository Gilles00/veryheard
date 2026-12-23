# Real Safari tests (D-144)

Playwright cannot drive the real Safari app (D-143). These tests drive **real Safari**, on the Mac and in the
iPhone Simulator, through Apple's `safaridriver`, which ships with macOS. They cover a few core journeys only;
everything else stays in Playwright (`browser-tests.md`).

## Storage

- **No downloads.** Safari and `safaridriver` come with macOS. The iPhone run uses an iOS Simulator runtime that
  Xcode already has (installed for Flutter work). When none is installed, the iPhone run is skipped. Never
  download one: `xcodebuild -downloadPlatform`, `xcodebuild -downloadAllPlatforms` and `xcrun simctl runtime add`
  are denied in `.claude/settings.json` (M0.0).
- **No npm packages.** The client below is about 200 lines on Node's built-in `fetch` and test runner. WebdriverIO
  was measured at about 130 MB of packages, so it is not used.
- **No screenshots** (D-228): a failing test names the page's URL and title; the Safari window is on screen while it runs.

## Privacy

Safari runs these tests in separate automation windows with an orange address bar. Each session starts empty, like
a private window, and cannot read your history, AutoFill data or saved passwords. While a test runs, Safari puts a
"glass pane" over the window so stray clicks do not interfere; to stop a stuck test, click the window and choose
**Stop Session**.

## Setup (Gordon, once)

1. Enable automation: run `safaridriver --enable` in Terminal (it asks for your Mac password), or in Safari choose
   Develop → Developer Settings… → **Allow remote automation**.
2. Check for an iPhone runtime: `xcrun simctl list runtimes` should list an iOS runtime. If it does not, iPhone
   runs are skipped; do not download one for this.
3. If the iPhone session is refused, open the Simulator's Settings → Safari → Advanced and turn on **Web
   Inspector** and **Remote Automation** (the settings Apple lists for iPhones).
4. If the Mac session times out ("timed out while connecting to a Safari instance") just after automation was turned
   on, quit Safari (⌘Q) and run again. In M0.6e the first Mac runs timed out this way and every later one passed.

## Running

Root `package.json` script: `"e2e:safari": "node --test --test-concurrency=1 \"tests/safari/*.test.ts\""`. Safari
allows one automation session at a time, so tests run one by one. Node 26 runs the `.ts` files directly (type
stripping): erasable TypeScript only (no enums, no parameter properties, `.ts` extensions in imports).

| Command | What it does |
|---|---|
| `E2E_BASE_URL=http://localhost:3000 pnpm e2e:safari` | Mac Safari (1440 × 900 window), then iPhone Simulator Safari |
| `SAFARI_TARGETS=mac pnpm e2e:safari` | Mac Safari only |
| `E2E_BASE_URL=<staging URL> pnpm e2e:safari` | Before a release (`docs/delivery/runbooks/deployments.md`) |

`E2E_BASE_URL` must be the local app or staging; the client refuses production hosts. `SAFARIDRIVER_PORT`
(default 4447) changes the driver's port.

## Journeys

| Journey | Added with |
|---|---|
| Customer home loads (smoke) | M0.6e |
| Sign in with a test account | M1 |
| Find a company and open its profile | M2 |
| Send a message with a photo and see the reply arrive | M3 |
| Follow a case to resolution and confirm it | M4 |
| Describe a problem to Veryheard AI and send the drafted case | M8 |

## Who runs it, and when

- **Claude Code on Gordon's Mac**, for work items that change customer web screens, once step 1 of the setup is
  done. The PR says "Real Safari: passed" or gives the skip reason. Safari windows open while it runs.
- **Before each production release**, against staging (release checklist).
- **Not in CI**: GitHub covers Safari with WebKit (D-143).

## Writing tests

- Find elements the way a person does: `findByText`, `findByLabel`. Use `find('[data-testid=…]')` only when nothing
  visible identifies the element.
- Each test starts and quits its own session and, when it fails, reports where the page was (`where()`).
- Test accounts use `@veryheard.test` addresses (`E2E_TEST_PASSWORD`).

## Reference client

M0.6e copied these files into `tests/safari/`, which is now the source: change the code there and this copy with it.
The copy had to pass the repository's strict type checks and lint (`tests/safari/tsconfig.json`, also run by
`pnpm typecheck`), so it differs from the first draft in a few lines: typed JSON, no `undefined` request body, an error
when no element is found, `String()` in template literals, `void test(…)`, only what tests use is exported, and
no screenshots (D-228). The
WebDriver calls were checked against ChromeDriver, which speaks the same W3C protocol; the Safari capabilities follow
Apple's documentation. First real run (M0.6e, 2026-12-24): the customer home passed in Mac Safari 27.2 and in the
iPhone Simulator (iOS 27.2), twice in a row.

`tests/safari/package.json` (no dependencies):

```json
{
  "private": true,
  "type": "module"
}
```

`tests/safari/webdriver.ts`:

```ts
// Minimal W3C WebDriver client for Apple's safaridriver (D-144).
// No npm packages: Node's fetch and child_process only. Erasable TypeScript, so `node --test` runs it as is.
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

export type Target = 'mac' | 'iphone';
type Json = Record<string, unknown>;

const CAPABILITIES: Record<Target, Json> = {
  mac: { browserName: 'safari', platformName: 'mac' },
  iphone: { browserName: 'safari', platformName: 'iOS', 'safari:useSimulator': true, 'safari:deviceType': 'iPhone' },
};
const MAC_WINDOW = { width: 1440, height: 900 };

const PRODUCTION_HOSTS = [
  'veryheard.com',
  'www.veryheard.com',
  'work.veryheard.com',
  'console.veryheard.com',
  'api.veryheard.com',
];

function baseUrl(): string {
  const url = process.env.E2E_BASE_URL;
  if (!url) throw new Error('Set E2E_BASE_URL (the local app or staging; never production)');
  if (PRODUCTION_HOSTS.includes(new URL(url).hostname))
    throw new Error('Real Safari tests never run against production');
  return url.replace(/\/$/, '');
}

/** Targets from SAFARI_TARGETS (default "mac,iphone"). */
export function targets(): Target[] {
  return (process.env.SAFARI_TARGETS ?? 'mac,iphone').split(',').map((t) => t.trim() as Target);
}

/** True when Xcode already has an iOS Simulator runtime. Never download one (D-144). */
function hasIosSimulatorRuntime(): boolean {
  try {
    const out = execFileSync('xcrun', ['simctl', 'list', 'runtimes', '--json'], { encoding: 'utf8' });
    const { runtimes } = JSON.parse(out) as { runtimes: { identifier: string; isAvailable: boolean }[] };
    return runtimes.some((r) => r.isAvailable && r.identifier.includes('.iOS-'));
  } catch {
    return false;
  }
}

/** Reason to skip a target on this machine, or false to run it. */
export function skipReason(target: Target): string | false {
  if (process.platform !== 'darwin') return 'real Safari runs only on macOS';
  if (target === 'iphone' && !hasIosSimulatorRuntime())
    return 'no iOS Simulator runtime installed (never download one, D-144)';
  return false;
}

async function request<T>(method: 'GET' | 'POST' | 'DELETE', url: string, body?: Json): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: { 'content-type': 'application/json' },
    ...(method === 'POST' ? { body: JSON.stringify(body ?? {}) } : {}),
  });
  const json = (await res.json()) as { value: unknown };
  if (!res.ok) {
    const v = (json.value ?? {}) as { error?: string; message?: string };
    throw new Error(`WebDriver ${method} ${url}: ${v.error ?? String(res.status)} ${v.message ?? ''}`.trim());
  }
  return json.value as T;
}

function xpathLiteral(s: string): string {
  if (!s.includes("'")) return `'${s}'`;
  if (!s.includes('"')) return `"${s}"`;
  return `concat('${s.split("'").join(`', "'", '`)}')`;
}

export class Session {
  readonly server: string;
  readonly id: string;
  private readonly driver: ChildProcess | undefined;

  constructor(server: string, id: string, driver?: ChildProcess) {
    this.server = server;
    this.id = id;
    this.driver = driver;
  }

  cmd<T = unknown>(method: 'GET' | 'POST' | 'DELETE', path: string, body?: Json): Promise<T> {
    return request<T>(method, `${this.server}/session/${this.id}${path}`, body);
  }

  async open(path: string): Promise<void> {
    await this.cmd('POST', '/url', { url: baseUrl() + path });
  }

  title(): Promise<string> {
    return this.cmd<string>('GET', '/title');
  }

  private async locate(using: 'css selector' | 'xpath', value: string): Promise<string> {
    const found = await this.cmd<Record<string, string>>('POST', '/element', { using, value });
    const element = Object.values(found)[0];
    if (element === undefined) throw new Error(`WebDriver found no element for ${value}`);
    return element;
  }

  /** CSS selector; prefer findByText / findByLabel, and data-testid only when nothing visible identifies it. */
  find(css: string): Promise<string> {
    return this.locate('css selector', css);
  }

  /** The innermost element whose whole visible text is `text`. */
  findByText(text: string): Promise<string> {
    const t = xpathLiteral(text);
    return this.locate('xpath', `//*[normalize-space(.)=${t}][not(.//*[normalize-space(.)=${t}])]`);
  }

  /** A form field by its <label> text or aria-label. */
  findByLabel(label: string): Promise<string> {
    const l = xpathLiteral(label);
    return this.locate(
      'xpath',
      `//*[@aria-label=${l}] | //*[@id=//label[normalize-space(.)=${l}]/@for] | //label[normalize-space(.)=${l}]//input`,
    );
  }

  async click(el: string): Promise<void> {
    await this.cmd('POST', `/element/${el}/click`);
  }

  async type(el: string, text: string): Promise<void> {
    await this.cmd('POST', `/element/${el}/value`, { text });
  }

  text(el: string): Promise<string> {
    return this.cmd<string>('GET', `/element/${el}/text`);
  }

  async waitFor(check: () => Promise<boolean>, timeoutMs = 10_000): Promise<void> {
    const end = Date.now() + timeoutMs;
    while (Date.now() < end) {
      if (await check().catch(() => false)) return;
      await sleep(200);
    }
    throw new Error(`Condition not met within ${String(timeoutMs)} ms`);
  }

  /**
   * Where the page is, for a failure message: its URL and title. No screenshot is saved: writing what the driver
   * returns over HTTP to disk is a CodeQL finding (js/http-to-file-access), and the runs are watched (D-228).
   */
  async where(): Promise<string> {
    const url = await this.cmd<string>('GET', '/url').catch(() => 'unknown URL');
    const title = await this.title().catch(() => 'unknown title');
    return `${url} (${title})`;
  }

  async quit(): Promise<void> {
    try {
      await this.cmd('DELETE', '');
    } finally {
      this.driver?.kill();
    }
  }
}

/** Open a session on any running WebDriver server. */
async function connect(server: string, alwaysMatch: Json, driver?: ChildProcess, windowSize?: Json): Promise<Session> {
  const created = await request<{ sessionId: string }>('POST', `${server}/session`, { capabilities: { alwaysMatch } });
  const session = new Session(server, created.sessionId, driver);
  await session.cmd('POST', '/timeouts', { implicit: 5_000, pageLoad: 30_000 });
  if (windowSize) await session.cmd('POST', '/window/rect', windowSize);
  return session;
}

/** Start Apple's safaridriver (ships with macOS) and open real Safari: on the Mac, or in the iPhone Simulator. */
export async function startSafari(target: Target): Promise<Session> {
  const port = Number(process.env.SAFARIDRIVER_PORT ?? 4447);
  const server = `http://127.0.0.1:${String(port)}`;
  const driver = spawn('safaridriver', ['--port', String(port)], { stdio: 'ignore' });
  let spawnError: Error | undefined;
  driver.once('error', (err) => {
    spawnError = err;
  });
  for (let i = 0; ; i++) {
    if (spawnError) throw new Error(`safaridriver did not start: ${spawnError.message}`);
    if (
      await request('GET', `${server}/status`).then(
        () => true,
        () => false,
      )
    )
      break;
    if (i === 50) {
      driver.kill();
      throw new Error('safaridriver did not answer; run `safaridriver --enable` once');
    }
    await sleep(100);
  }
  try {
    return await connect(server, CAPABILITIES[target], driver, target === 'mac' ? MAC_WINDOW : undefined);
  } catch (err) {
    driver.kill();
    throw err;
  }
}
```

`tests/safari/smoke.test.ts`:

```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { skipReason, startSafari, targets } from './webdriver.ts';

for (const target of targets()) {
  void test(`customer home loads in real Safari (${target})`, { skip: skipReason(target) }, async () => {
    const safari = await startSafari(target);
    try {
      await safari.open('/');
      assert.match(await safari.title(), /Veryheard/);
      await safari.find('main');
    } catch (err) {
      throw new Error(`Failed at ${await safari.where()}`, { cause: err });
    } finally {
      await safari.quit();
    }
  });
}
```
