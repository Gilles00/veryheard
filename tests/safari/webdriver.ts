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
