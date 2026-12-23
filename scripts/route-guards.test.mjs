// Fail-closed coverage of the route guards (M0.6f, D-221). A layout's check does not re-run on client navigation, and
// route handlers and server actions skip layouts altogether (Next.js 16 guides/authentication.md), so every entry point
// checks for itself. In each guarded app, every route file and every file with a server action is either inside the
// guarded segment, where each exported function and inline server action starts with `await guard(…)`, or on one of
// the app's public lists. Anything else fails, so a new public route or action is a visible change to this file. Files
// are parsed (typescript-eslint, as lint does), not matched as text, so comments, strings and shadowed names cannot pass.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import tseslint from 'typescript-eslint';

const root = fileURLToPath(new URL('..', import.meta.url));

const APPS = [
  { app: 'workspace', guard: 'requireOrgAccess', guarded: 'app/o/[slug]/', public: ['app/layout.tsx', 'app/page.tsx'] },
  // Every console route but `/sign-in` needs a platform role (D-221).
  {
    app: 'console',
    guard: 'requirePlatformAccess',
    guarded: 'app/(platform)/',
    public: ['app/layout.tsx', 'app/sign-in/'],
  },
];
// Server actions outside the guarded segments, each listed on purpose (none yet). A public route file is not a licence
// for an action in it.
const PUBLIC_ACTIONS = { workspace: [], console: [] };

// Next's route files: each one renders or answers a request by itself. `error` and `global-error` must be client
// components; every other one in a guarded segment starts with the guard.
const ROUTE_FILE =
  /^(page|layout|template|default|route|loading|not-found|forbidden|unauthorized|global-not-found|error|global-error|opengraph-image|twitter-image|icon|apple-icon|sitemap|robots|manifest)\.(js|jsx|ts|tsx|mdx)$/;
const CLIENT_ONLY = /^(error|global-error)\./;
const SOURCE_FILE = /\.(js|jsx|ts|tsx|mjs|mdx)$/;
// Skipped at the app's root only; a directory with one of these names anywhere else is still read.
const SKIPPED_AT_ROOT = new Set(['node_modules', '.next', '.turbo', 'e2e', 'test-results', 'playwright-report']);
// Router roots Next would serve beside `app/`: none may exist.
const OTHER_ROUTERS = ['pages', 'src'];

// Segment config a guarded file may export. Anything that lets Next cache a render or a fetch could serve one person's
// guarded answer to another, so only values that keep every request dynamic and uncached are listed.
const SEGMENT_CONFIG = new Map([
  ['dynamic', (v) => v === 'force-dynamic'],
  ['fetchCache', (v) => ['default-no-store', 'only-no-store', 'force-no-store'].includes(v)],
  ['revalidate', (v) => v === 0],
  ['runtime', (v) => v === 'nodejs'],
  ['dynamicParams', (v) => typeof v === 'boolean'],
  ['maxDuration', (v) => typeof v === 'number'],
]);
const STATIC_EXPORTS = new Set(['metadata', 'viewport']);

/** The file's syntax tree; throws when it cannot be parsed. */
const parse = (source, file) =>
  tseslint.parser.parseForESLint(source, {
    ecmaVersion: 'latest',
    sourceType: 'module',
    ecmaFeatures: { jsx: !file.endsWith('.ts') },
    filePath: file,
    loc: true,
    range: true,
  });

const isFunction = (n) => ['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'].includes(n?.type);
const bodyOf = (fn) => (fn.body?.type === 'BlockStatement' ? fn.body.body : []);
const isDirective = (s) => s.type === 'ExpressionStatement' && s.directive !== undefined;
/** The directives a body starts with, by their value (so an escaped `'use\x20server'` still counts). */
const prologue = (body) => {
  const out = [];
  for (const s of body) {
    if (!isDirective(s)) break;
    out.push(s.expression.value);
  }
  return out;
};
const line = (n) => String(n.loc.start.line);

/** Every node under `node`, with its parent and the key that holds it. */
function* walk(node, keys, key = null, parent = null) {
  yield { node, key, parent };
  for (const k of keys[node.type] ?? []) for (const c of [node[k]].flat()) if (c?.type) yield* walk(c, keys, k, node);
}

/** A value fixed when the file is written: literals, and arrays and plain objects of them. */
function isStatic(n) {
  if (n?.type === 'Literal') return true;
  if (n?.type === 'TemplateLiteral') return n.expressions.length === 0;
  if (n?.type === 'ArrayExpression') return n.elements.every((e) => e !== null && isStatic(e));
  if (n?.type === 'ObjectExpression')
    return n.properties.every((p) => p.type === 'Property' && !p.computed && p.kind === 'init' && isStatic(p.value));
  return false;
}

const hasActions = ({ ast, visitorKeys }) =>
  prologue(ast.body).includes('use server') ||
  [...walk(ast, visitorKeys)].some(({ node }) => isFunction(node) && prologue(bodyOf(node)).includes('use server'));

/** Why a guarded or action file might answer a request without starting with `await guard(…)`. */
function unguarded({ ast, visitorKeys }, { guard, file, guardModule }) {
  const problems = new Set();
  const actionsOnly = prologue(ast.body).includes('use server');
  let guardedFunctions = 0;
  const guardsFirst = (fn, what) => {
    guardedFunctions += 1;
    const first = bodyOf(fn).find((s) => !isDirective(s));
    const call =
      first?.type === 'ExpressionStatement' && first.expression.type === 'AwaitExpression' && first.expression.argument;
    if (!fn.async || call?.type !== 'CallExpression' || call.callee.type !== 'Identifier' || call.callee.name !== guard)
      problems.add(`${what} does not start with await ${guard}()`);
  };
  const exportConst = (v) => {
    const name = v.id.type === 'Identifier' ? v.id.name : '(a pattern)';
    if (isFunction(v.init)) return guardsFirst(v.init, `export ${name}`);
    if (actionsOnly) return problems.add(`export ${name} is not a function in a server action file`);
    if (STATIC_EXPORTS.has(name) && isStatic(v.init)) return;
    const allowed = SEGMENT_CONFIG.get(name);
    if (!(allowed && v.init?.type === 'Literal' && allowed(v.init.value)))
      problems.add(`export ${name} is neither a guarded function nor an allowed segment config value`);
  };

  for (const s of ast.body) {
    if (!/^(Export|TSExport)/.test(s.type) || s.exportKind === 'type') continue;
    const d = s.declaration;
    if (s.type === 'ExportDefaultDeclaration' && isFunction(d)) guardsFirst(d, 'the default export');
    else if (d?.type === 'FunctionDeclaration') guardsFirst(d, `export ${d.id.name}`);
    else if (d?.type === 'VariableDeclaration' && d.kind === 'const') d.declarations.forEach(exportConst);
    else if (d?.type === 'TSTypeAliasDeclaration' || d?.type === 'TSInterfaceDeclaration') continue;
    else problems.add(`the export on line ${line(s)} is not a function that starts with await ${guard}()`);
  }

  let imported = false;
  for (const { node, key, parent } of walk(ast, visitorKeys)) {
    if (isFunction(node) && prologue(bodyOf(node)).includes('use server'))
      guardsFirst(node, `the server action on line ${line(node)}`);
    if (isDirective(node) && String(node.expression.value).startsWith('use cache'))
      problems.add(`line ${line(node)}: a cache directive would share one person's guarded answer with others`);
    if (node.type !== 'Identifier' || node.name !== guard || key === 'imported') continue;
    if (parent.type === 'ImportSpecifier') {
      const from = ast.body.find((b) => b.type === 'ImportDeclaration' && b.specifiers.includes(parent));
      const target = resolve(dirname(file), from.source.value).replace(/\.(ts|tsx|js|mjs)$/, '');
      const typeOnly = from.importKind === 'type' || parent.importKind === 'type';
      if (parent.imported.name === guard && !typeOnly && target === guardModule) imported = true;
      else problems.add(`${guard} is not imported from the app's server/guard`);
    } else if (!(key === 'callee' && parent.type === 'CallExpression')) {
      problems.add(`line ${line(node)}: ${guard} is used as something other than a call to the imported guard`);
    }
  }
  if (guardedFunctions > 0 && !imported) problems.add(`${guard} is not imported from the app's server/guard`);
  return [...problems];
}

function* sourceFiles(dir, atRoot = true) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && !(atRoot && SKIPPED_AT_ROOT.has(entry.name)))
      yield* sourceFiles(join(dir, entry.name), false);
    else if (entry.isFile() && SOURCE_FILE.test(entry.name)) yield join(dir, entry.name);
  }
}

/** Every route file and server-action file of an app that is neither guarded nor listed, with the reason. */
function coverage({ app, guard, guarded, public: open }, base = join(root, 'apps', app)) {
  const listed = (list, path) => list.some((p) => (p.endsWith('/') ? path.startsWith(p) : path === p));
  const problems = OTHER_ROUTERS.filter((d) => existsSync(join(base, d))).map(
    (d) => `${d}/: Next would serve it unchecked`,
  );
  const seen = [];
  for (const file of sourceFiles(base)) {
    const path = relative(base, file);
    const name = path.split('/').at(-1) ?? '';
    const isRoute = path.startsWith('app/') && ROUTE_FILE.test(name);
    let parsed;
    try {
      parsed = parse(readFileSync(file, 'utf8'), file);
    } catch {
      problems.push(`${path}: cannot be parsed, so it cannot be checked`);
      continue;
    }
    const actions = hasActions(parsed);
    if (!isRoute && !actions) continue;
    if (path.startsWith(guarded)) {
      seen.push(path);
      if (isRoute && CLIENT_ONLY.test(name)) {
        if (!prologue(parsed.ast.body).includes('use client')) problems.push(`${path}: must be a client component`);
        continue;
      }
      const guardModule = join(base, 'server', 'guard');
      for (const problem of unguarded(parsed, { guard, file, guardModule })) problems.push(`${path}: ${problem}`);
    } else if (actions && !listed(PUBLIC_ACTIONS[app] ?? [], path)) {
      problems.push(`${path}: a server action outside ${guarded} and not on the public actions list`);
    } else if (isRoute && !listed(open, path)) {
      problems.push(`${path}: outside ${guarded} and not on the public list`);
    }
  }
  return { problems, seen };
}

for (const config of APPS) {
  test(`${config.app}: every route and server action outside the public lists awaits ${config.guard}() first`, () => {
    const { problems, seen } = coverage(config);
    assert.deepEqual(problems, []);
    // The guarded segment exists, so this test cannot pass by finding nothing.
    for (const file of ['layout.tsx', 'page.tsx']) assert.ok(seen.includes(`${config.guarded}${file}`), file);
  });
}

// Fixtures: a file at app/o/[slug]/page.tsx of a workspace at `base`.
const base = join(root, 'apps', 'fixture');
const fixtureFile = join(base, 'app', 'o', '[slug]', 'page.tsx');
const check = (source, file = fixtureFile) =>
  unguarded(parse(source, file), { guard: 'requireOrgAccess', file, guardModule: join(base, 'server', 'guard') });
const imp = `import { requireOrgAccess } from '../../../server/guard';\n`;
const page = (body) => `${imp}${body}`;
const guardedPage = (rest = '') =>
  page(`export default async function Page() {\n  await requireOrgAccess('a');\n}\n${rest}`);

test('accepts guarded pages, layouts, handlers and actions, and allowed segment config', () => {
  const sources = [
    guardedPage(
      `export const metadata = { title: 'x', robots: { index: false } };\nexport const dynamic = 'force-dynamic';\n`,
    ),
    guardedPage(
      `export const fetchCache = 'only-no-store';\nexport const revalidate = 0;\nexport type Props = { a: 1 };\n`,
    ),
    page(
      `export async function GET() {\n  await requireOrgAccess('a');\n}\nexport const POST = async () => {\n  await requireOrgAccess('a');\n};\n`,
    ),
    `'use server';\n${imp}export async function save() {\n  await requireOrgAccess('a');\n}\n`,
    page(
      `export default async function Page() {\n  await requireOrgAccess('a');\n  async function act() {\n    'use server';\n    await requireOrgAccess('a');\n  }\n}\n`,
    ),
  ];
  for (const source of sources) assert.deepEqual(check(source), [], source);
});

test('refuses every way an entry point can skip the guard or run before it', () => {
  const sources = {
    'no guard': page(`export default async function Page() {\n  return null;\n}\n`),
    'not async': page(`export default function Page() {\n  requireOrgAccess('a');\n}\n`),
    'one handler unguarded': page(
      `export async function GET() {\n  await requireOrgAccess('a');\n}\nexport async function POST() {}\n`,
    ),
    'guard not first': page(
      `export default async function Page() {\n  const d = await load();\n  await requireOrgAccess('a');\n}\n`,
    ),
    'guard only in a comment': page(
      `export default async function Page() {\n  load(); // await requireOrgAccess('a');\n}\n`,
    ),
    'guard only in a later helper': page(
      `export default async function Page() {}\nasync function h() {\n  await requireOrgAccess('a');\n}\n`,
    ),
    'guard inside a condition': page(
      `export default async function Page() {\n  if (x) await requireOrgAccess('a');\n}\n`,
    ),
    'arrow with an expression body': page(`export const GET = async () => requireOrgAccess('a');\n`),
    'wrapped handler': page(`export const GET = wrap(async () => {\n  await requireOrgAccess('a');\n});\n`),
    're-export': page(`async function GET() {\n  await requireOrgAccess('a');\n}\nexport { GET };\n`),
    'export from': page(`export { GET } from './other';\n`),
    'let export': page(`export let dynamic = 'force-dynamic';\n`),
    'last inline action unguarded': guardedPage(
      `async function act() {\n  'use server';\n  await requireOrgAccess('a');\n}\nasync function act2() {\n  'use server';\n}\n`,
    ),
    'escaped use server': guardedPage(`async function act() {\n  'use\\x20server';\n  return 1;\n}\n`),
    'action guarded too late': guardedPage(
      `async function act() {\n  'use server';\n  await save();\n  await requireOrgAccess('a');\n}\n`,
    ),
    'config in an action file': `'use server';\n${imp}export const dynamic = 'force-dynamic';\n`,
    'fetchCache force-cache': guardedPage(`export const fetchCache = 'force-cache';\n`),
    'dynamic force-static': guardedPage(`export const dynamic = 'force-static';\n`),
    'revalidate 60': guardedPage(`export const revalidate = 60;\n`),
    'unknown config': guardedPage(`export const toString = 'x';\n`),
    'metadata from a call': guardedPage(`export const metadata = { title: load() };\n`),
    'use cache': guardedPage(`async function data() {\n  'use cache';\n}\n`),
    'shadowed by a const': `const requireOrgAccess = async () => {};\nexport default async function Page() {\n  await requireOrgAccess('a');\n}\n`,
    'shadowed by a parameter': page(
      `export default async function Page({ requireOrgAccess }) {\n  await requireOrgAccess('a');\n}\n`,
    ),
    reassigned: guardedPage(`requireOrgAccess = async () => {};\n`),
    'type-only import': `import { type requireOrgAccess } from '../../../server/guard';\nexport default async function Page() {\n  await requireOrgAccess('a');\n}\n`,
    'imported from elsewhere': `import { requireOrgAccess } from './guard';\nexport default async function Page() {\n  await requireOrgAccess('a');\n}\n`,
    'renamed import': `import { other as requireOrgAccess } from '../../../server/guard';\nexport default async function Page() {\n  await requireOrgAccess('a');\n}\n`,
  };
  for (const [what, source] of Object.entries(sources)) assert.notDeepEqual(check(source), [], what);
});

test('reads the whole app: other routers, nested skipped names, public actions and client-only files', () => {
  const app = mkdtempSync(join(tmpdir(), 'route-guards-'));
  const write = (path, source) => {
    mkdirSync(dirname(join(app, path)), { recursive: true });
    writeFileSync(join(app, path), source);
  };
  try {
    write('app/layout.tsx', `export default function Root() {\n  async function act() {\n    'use server';\n  }\n}\n`);
    write('app/o/[slug]/page.tsx', guardedPage());
    write('app/o/[slug]/loading.tsx', `export default async function Loading() {}\n`);
    write('app/o/[slug]/error.tsx', `export default function Failed() {}\n`);
    write('app/o/[slug]/e2e/page.tsx', `export default async function Page() {}\n`);
    write('app/o/[slug]/broken/page.tsx', `export default async function Page( {\n`);
    write('app/node_modules/x/page.tsx', `export default function Page() {}\n`);
    write('lib/save.ts', `'use server';\nexport async function save() {}\n`);
    write('pages/index.tsx', `export default function Home() {}\n`);
    write('e2e/page.tsx', `export default function NotARoute() {}\n`);
    const { problems } = coverage(
      { app: 'workspace', guard: 'requireOrgAccess', guarded: 'app/o/[slug]/', public: ['app/layout.tsx'] },
      app,
    );
    assert.deepEqual([...new Set(problems.map((p) => p.split(':')[0]))].sort(), [
      'app/layout.tsx',
      'app/node_modules/x/page.tsx',
      'app/o/[slug]/broken/page.tsx',
      'app/o/[slug]/e2e/page.tsx',
      'app/o/[slug]/error.tsx',
      'app/o/[slug]/loading.tsx',
      'lib/save.ts',
      'pages/',
    ]);
  } finally {
    rmSync(app, { recursive: true, force: true });
  }
});
