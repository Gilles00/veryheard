// Fail-closed coverage of the route guards (M0.6f, D-221). A layout's check does not re-run on client navigation, and
// route handlers and server actions skip layouts altogether (Next.js 16 guides/authentication.md), so every entry point
// checks for itself. In each guarded app, every route file and every file with a server action is either inside the
// guarded segment, where each exported function and inline server action awaits the guard, or on the app's public list.
// Anything else fails, so a new public route or action is a visible change to this file.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

const APPS = [
  {
    app: 'workspace',
    guard: 'requireOrgAccess',
    guarded: 'app/o/[slug]/',
    public: ['app/layout.tsx', 'app/page.tsx'],
  },
  // Every console route but `/sign-in` needs a platform role (D-221).
  {
    app: 'console',
    guard: 'requirePlatformAccess',
    guarded: 'app/(platform)/',
    public: ['app/layout.tsx', 'app/sign-in/'],
  },
];

// Next's route files: each one answers a request by itself.
const ROUTE_FILE =
  /^(page|layout|template|default|route|opengraph-image|twitter-image|icon|apple-icon|sitemap|robots|manifest)\.(js|jsx|ts|tsx|mdx)$/;
const SOURCE_FILE = /\.(js|jsx|ts|tsx|mjs)$/;
const SKIPPED_DIRS = new Set(['node_modules', '.next', 'e2e', 'test-results', 'playwright-report']);
const USE_SERVER = /(['"])use server\1/g;
const HAS_USE_SERVER = /(['"])use server\1/;

const withoutComments = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/** Why each exported function or inline server action in `source` might answer a request without `await guard(…)`. */
function unguarded(source, guard) {
  const code = withoutComments(source);
  const problems = [];
  const starts = [];
  for (const m of code.matchAll(/^export\s+(?!type\b|interface\b)(.*)$/gm)) {
    const rest = m[1];
    if (/^(default\s+)?async\s+function\b/.test(rest)) starts.push({ at: m.index, what: rest.slice(0, 60) });
    else if (/^const\s+\w+\s*(:[^=]+)?=\s*([{['"\d]|true\b|false\b|null\b)/.test(rest))
      continue; // segment config
    else problems.push(`declare "export ${rest.slice(0, 40)}" as an async function that awaits ${guard}()`);
  }
  for (const m of code.matchAll(USE_SERVER)) {
    // A directive at the top of the file makes every export an action; the exports are checked above.
    if (code.slice(0, m.index).trim() !== '') starts.push({ at: m.index, what: 'an inline server action' });
  }
  starts.sort((a, b) => a.at - b.at);
  const call = new RegExp(`\\bawait\\s+${guard}\\s*\\(`);
  starts.forEach(({ at, what }, i) => {
    if (!call.test(code.slice(at, starts[i + 1]?.at ?? code.length)))
      problems.push(`${what} does not await ${guard}()`);
  });
  const imported = new RegExp(`import\\s*\\{[^}]*\\b${guard}\\b[^}]*\\}\\s*from\\s*['"][^'"]*server/guard['"]`);
  if (starts.length > 0 && !imported.test(code)) problems.push(`${guard} is not imported from server/guard`);
  return problems;
}

function* sourceFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && !SKIPPED_DIRS.has(entry.name)) yield* sourceFiles(join(dir, entry.name));
    else if (entry.isFile() && SOURCE_FILE.test(entry.name)) yield join(dir, entry.name);
  }
}

/** Every route file and server-action file of an app that is neither guarded nor public, with the reason. */
function coverage({ app, guard, guarded, public: open }) {
  const base = join(root, 'apps', app);
  const problems = [];
  const seen = [];
  for (const file of sourceFiles(base)) {
    const path = relative(base, file);
    const source = readFileSync(file, 'utf8');
    const isRoute = path.startsWith('app/') && ROUTE_FILE.test(path.split('/').at(-1) ?? '');
    if (!isRoute && !HAS_USE_SERVER.test(source)) continue;
    if (path.startsWith(guarded)) {
      seen.push(path);
      for (const problem of unguarded(source, guard)) problems.push(`${path}: ${problem}`);
    } else if (!open.some((p) => (p.endsWith('/') ? path.startsWith(p) : path === p))) {
      problems.push(`${path}: outside ${guarded} and not on the public list`);
    }
  }
  return { problems, seen };
}

for (const config of APPS) {
  test(`${config.app}: every route and server action outside the public list awaits ${config.guard}()`, () => {
    const { problems, seen } = coverage(config);
    assert.deepEqual(problems, []);
    // The guarded segment exists, so this test cannot pass by finding nothing.
    for (const file of ['layout.tsx', 'page.tsx']) assert.ok(seen.includes(`${config.guarded}${file}`), file);
  });
}

const page = (body) => `import { requireOrgAccess } from '../../../server/guard';\n${body}`;

test('accepts guarded pages, layouts, handlers and actions, and static segment config', () => {
  const sources = [
    page(
      `export const metadata = { title: 'x' };\nexport default async function Page() {\n  await requireOrgAccess('a');\n}\n`,
    ),
    page(
      `export async function GET() {\n  await requireOrgAccess('a');\n}\nexport async function POST() {\n  await requireOrgAccess('a');\n}\n`,
    ),
    `'use server';\nimport { requireOrgAccess } from '../server/guard';\nexport async function save() {\n  await requireOrgAccess('a');\n}\n`,
    page(
      `export default async function Page() {\n  await requireOrgAccess('a');\n  async function act() {\n    'use server';\n    await requireOrgAccess('a');\n  }\n}\n`,
    ),
  ];
  for (const source of sources) assert.deepEqual(unguarded(source, 'requireOrgAccess'), [], source);
});

test('refuses every way an entry point can skip the guard', () => {
  const sources = [
    page(`export default async function Page() {\n  return null;\n}\n`),
    page(`export default function Page() {\n  return null;\n}\n`),
    page(
      `export async function GET() {\n  await requireOrgAccess('a');\n}\nexport async function POST() {\n  return null;\n}\n`,
    ),
    page(`export const GET = async () => {\n  await requireOrgAccess('a');\n};\n`),
    page(`async function GET() {\n  await requireOrgAccess('a');\n}\nexport { GET };\n`),
    page(
      `export default async function Page() {\n  await requireOrgAccess('a');\n  async function act() {\n    'use server';\n    return 1;\n  }\n}\n`,
    ),
    page(`export default async function Page() {\n  // await requireOrgAccess('a');\n  return null;\n}\n`),
    `const requireOrgAccess = async () => {};\nexport default async function Page() {\n  await requireOrgAccess('a');\n}\n`,
  ];
  for (const source of sources) assert.notDeepEqual(unguarded(source, 'requireOrgAccess'), [], source);
});
