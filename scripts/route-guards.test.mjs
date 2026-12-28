// Fail-closed coverage of the route guards (M0.6f, D-221). A layout's check does not re-run on client navigation, and
// route handlers and server actions skip layouts altogether (Next.js 16 guides/authentication.md), so every entry point
// checks for itself. In each guarded app, every route file and every file with a server action is either inside the
// guarded segment, where each exported function and inline server action starts with `await guard(…)`, or on one of
// the app's public lists. Anything else fails, so a new public route or action is a visible change to this file. Files
// are parsed (typescript-eslint, as lint does), not matched as text, so comments, strings and shadowed names cannot pass.
// Nothing in these apps or in the shared packages may cache a render or a fetch (no cache directive, no caching API
// from `next/cache`, no caching segment config in any route file), so `getMe` is asked on every request.
import assert from 'node:assert/strict';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import tseslint from 'typescript-eslint';

const root = fileURLToPath(new URL('..', import.meta.url));

const APPS = [
  // The same-origin `/v1` route forwards a call as the caller's own verified user; the API decides access (D-224).
  {
    app: 'workspace',
    guard: 'requireOrgAccess',
    guarded: 'app/o/[slug]/',
    // `/.well-known/security.txt` is the RFC 9116 contact file (M0.9c): a constant text, no data.
    public: ['app/layout.tsx', 'app/page.tsx', 'app/v1/[...path]/route.ts', 'app/.well-known/security.txt/route.ts'],
  },
  // Every console route but `/sign-in` and `/v1` needs a platform role (D-221, D-224).
  {
    app: 'console',
    guard: 'requirePlatformAccess',
    guarded: 'app/(platform)/',
    public: ['app/layout.tsx', 'app/sign-in/', 'app/v1/[...path]/route.ts'],
  },
];
// Server actions outside the guarded segments, each listed on purpose (none yet). A public route file is not a licence
// for an action in it, and an action in a shared package would be an endpoint of every app that imports it.
const PUBLIC_ACTIONS = { workspace: [], console: [], packages: [] };

// Next's route files: each one renders or answers a request by itself; metadata images may be numbered (`icon1.tsx`).
// `error` and `global-error` must be client components; every other one in a guarded segment starts with the guard.
const ROUTE_FILE =
  /^(page|layout|template|default|route|loading|not-found|forbidden|unauthorized|global-not-found|error|global-error|(opengraph-image|twitter-image|icon|apple-icon)\d?|sitemap|robots|manifest)\.(js|jsx|ts|tsx|mjs|mts|cjs|cts|mdx)$/;
const CLIENT_ONLY = /^(error|global-error)\./;
const SOURCE_FILE = /\.(js|jsx|ts|tsx|mjs|mts|cjs|cts|mdx)$/;
const JSX_FILE = /\.(js|jsx|tsx|mjs|cjs)$/;
// Skipped at the app's or package's root only; a directory with one of these names anywhere else is still read.
const SKIPPED_AT_ROOT = new Set(['node_modules', '.next', '.turbo', 'e2e', 'test-results', 'playwright-report']);
// Router roots Next would serve beside `app/`: none may exist.
const OTHER_ROUTERS = ['pages', 'src'];

// Segment config any route file may export, public or guarded: a parent layout's config applies to the routes under it.
// Anything that lets Next cache a render or a fetch could answer with an old `getMe`, so only values that keep every
// request dynamic and uncached are listed.
const SEGMENT_CONFIG = new Map([
  ['dynamic', (v) => v === 'force-dynamic'],
  ['fetchCache', (v) => ['default-no-store', 'only-no-store', 'force-no-store'].includes(v)],
  ['revalidate', (v) => v === 0],
  ['runtime', (v) => v === 'nodejs'],
  ['dynamicParams', (v) => typeof v === 'boolean'],
  ['maxDuration', (v) => typeof v === 'number'],
]);
const STATIC_EXPORTS = new Set(['metadata', 'viewport']);
// What may be imported from `next/cache`: only what clears a cache or turns caching off.
const NEXT_CACHE_ALLOWED = new Set(['revalidatePath', 'revalidateTag', 'updateTag', 'refresh', 'unstable_noStore']);
// Every way to Next's caching code: `next/cache`, its file, or Next's internals (Next ships no `exports` map).
const NEXT_CACHE = /^next\/(cache(\.js)?|dist\/.*)$/;
const MODULE_NODES = new Set([
  'ImportDeclaration',
  'ExportNamedDeclaration',
  'ExportAllDeclaration',
  'ImportExpression',
]);

/** The file's syntax tree; throws when it cannot be parsed. */
const parse = (source, file) =>
  tseslint.parser.parseForESLint(source, {
    ecmaVersion: 'latest',
    sourceType: 'module',
    ecmaFeatures: { jsx: JSX_FILE.test(file) },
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

/** A guard argument that runs no code of its own: a literal, a name, a property read, or `(await params).slug`. */
function isPlainArgument(n) {
  if (n.type === 'Literal' || n.type === 'Identifier') return true;
  if (n.type !== 'MemberExpression' || n.computed) return false;
  return isPlainArgument(n.object) || (n.object.type === 'AwaitExpression' && n.object.argument.type === 'Identifier');
}

const hasActions = ({ ast, visitorKeys }) =>
  prologue(ast.body).includes('use server') ||
  [...walk(ast, visitorKeys)].some(({ node }) => isFunction(node) && prologue(bodyOf(node)).includes('use server'));

const requires = (n) => n.type === 'CallExpression' && n.callee.type === 'Identifier' && n.callee.name === 'require';

/** Cache directives and caching APIs anywhere in a file: either could answer with an old render or `getMe`. */
function caching({ ast, visitorKeys }) {
  const problems = [];
  for (const { node } of walk(ast, visitorKeys)) {
    if (isDirective(node) && String(node.expression.value).startsWith('use cache'))
      problems.push(`line ${line(node)}: a cache directive could answer with an old render or getMe`);
    // Imports, re-exports, `import()` and `require()`: a module named by anything but a fixed string cannot be checked.
    const spec = requires(node) ? node.arguments[0] : MODULE_NODES.has(node.type) ? node.source : null;
    if (!spec) continue;
    const name =
      spec.type === 'Literal'
        ? spec.value
        : spec.type === 'TemplateLiteral' && spec.expressions.length === 0
          ? spec.quasis[0].value.cooked
          : null;
    if (typeof name !== 'string') {
      problems.push(`line ${line(node)}: a module named at run time cannot be checked for caching`);
      continue;
    }
    if (!NEXT_CACHE.test(name)) continue;
    const onlyClears =
      name === 'next/cache' &&
      node.type === 'ImportDeclaration' &&
      node.importKind !== 'type' &&
      node.specifiers.every((x) => x.type === 'ImportSpecifier' && NEXT_CACHE_ALLOWED.has(x.imported.name));
    if (!onlyClears) problems.push(`line ${line(node)}: next/cache is used for more than clearing a cache`);
  }
  return problems;
}

/** Exported values of a route file that are neither functions nor allowed segment config. */
function segmentConfig({ ast }) {
  const problems = [];
  for (const s of ast.body) {
    // An export list, a re-export or `export *` could carry segment config past the check below; only types may.
    const list = (s.type === 'ExportNamedDeclaration' && !s.declaration) || s.type === 'ExportAllDeclaration';
    const typesOnly = s.exportKind === 'type' || (s.specifiers ?? [null]).every((x) => x?.exportKind === 'type');
    if (list && !typesOnly) problems.push(`line ${line(s)}: an export list or re-export could carry segment config`);
    if (s.type !== 'ExportNamedDeclaration' || s.declaration?.type !== 'VariableDeclaration') continue;
    for (const v of s.declaration.declarations) {
      if (isFunction(v.init)) continue;
      const name = v.id.type === 'Identifier' ? v.id.name : '(a pattern)';
      const allowed = SEGMENT_CONFIG.get(name);
      const ok = STATIC_EXPORTS.has(name)
        ? isStatic(v.init)
        : allowed && v.init?.type === 'Literal' && allowed(v.init.value);
      if (s.declaration.kind !== 'const' || !ok) problems.push(`export ${name} is not an allowed segment config value`);
    }
  }
  return problems;
}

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
    else if (!call.arguments.every(isPlainArgument))
      problems.add(`${what} runs code in the arguments of ${guard}(), before it`);
    // Default values and computed keys in the parameters run before the body.
    const params = fn.params.flatMap((p) => [...walk(p, visitorKeys)]);
    if (params.some(({ node }) => node.type === 'AssignmentPattern' || (node.type === 'Property' && node.computed)))
      problems.add(`${what} runs code in its parameters, before ${guard}()`);
  };

  for (const s of ast.body) {
    if (!/^(Export|TSExport)/.test(s.type) || s.exportKind === 'type') continue;
    const d = s.declaration;
    if (s.type === 'ExportDefaultDeclaration' && isFunction(d)) guardsFirst(d, 'the default export');
    else if (d?.type === 'FunctionDeclaration') guardsFirst(d, `export ${d.id.name}`);
    else if (d?.type === 'VariableDeclaration' && d.kind === 'const')
      for (const v of d.declarations) {
        const name = v.id.type === 'Identifier' ? v.id.name : '(a pattern)';
        if (isFunction(v.init)) guardsFirst(v.init, `export ${name}`);
        else if (actionsOnly) problems.add(`export ${name} is not a function in a server action file`);
        // Other values are segment config, checked in every route file by `segmentConfig`.
      }
    else if (d?.type === 'TSTypeAliasDeclaration' || d?.type === 'TSInterfaceDeclaration') continue;
    else problems.add(`the export on line ${line(s)} is not a function that starts with await ${guard}()`);
  }

  let imported = false;
  for (const { node, key, parent } of walk(ast, visitorKeys)) {
    if (isFunction(node) && prologue(bodyOf(node)).includes('use server'))
      guardsFirst(node, `the server action on line ${line(node)}`);
    if (node.type !== 'Identifier' || node.name !== guard || key === 'imported') continue;
    if (parent.type === 'ImportSpecifier') {
      const from = ast.body.find((b) => b.type === 'ImportDeclaration' && b.specifiers.includes(parent));
      const target = resolve(dirname(file), from.source.value).replace(SOURCE_FILE, '');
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

/** Every source file under `dir`, parsed; a symbolic link is a problem, since Next follows it and this walk does not. */
function* parsedFiles(dir, top = dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name);
    const path = relative(top, file);
    if (entry.isSymbolicLink()) yield { path, problem: 'a symbolic link, which these checks cannot follow' };
    else if (entry.isDirectory() && !(dir === top && SKIPPED_AT_ROOT.has(entry.name))) yield* parsedFiles(file, top);
    else if (entry.isFile() && SOURCE_FILE.test(entry.name)) {
      try {
        yield { path, file, parsed: parse(readFileSync(file, 'utf8'), file) };
      } catch {
        yield { path, problem: 'cannot be parsed, so it cannot be checked' };
      }
    }
  }
}

const listed = (list, path) => list.some((p) => (p.endsWith('/') ? path.startsWith(p) : path === p));

/** Every route file and server-action file of an app that is neither guarded nor listed, with the reason. */
function coverage({ app, guard, guarded, public: open }, base = join(root, 'apps', app)) {
  const problems = OTHER_ROUTERS.filter((d) => existsSync(join(base, d))).map(
    (d) => `${d}/: Next would serve it unchecked`,
  );
  const seen = [];
  for (const { path, file, parsed, problem } of parsedFiles(base)) {
    if (problem) {
      problems.push(`${path}: ${problem}`);
      continue;
    }
    for (const p of caching(parsed)) problems.push(`${path}: ${p}`);
    const name = path.split('/').at(-1) ?? '';
    const isRoute = path.startsWith('app/') && ROUTE_FILE.test(name);
    const actions = hasActions(parsed);
    if (isRoute) for (const p of segmentConfig(parsed)) problems.push(`${path}: ${p}`);
    if (!isRoute && !actions) continue;
    if (path.startsWith(guarded)) {
      seen.push(path);
      if (isRoute && CLIENT_ONLY.test(name)) {
        if (!prologue(parsed.ast.body).includes('use client')) problems.push(`${path}: must be a client component`);
        continue;
      }
      const guardModule = join(base, 'server', 'guard');
      for (const p of unguarded(parsed, { guard, file, guardModule })) problems.push(`${path}: ${p}`);
    } else if (actions && !listed(PUBLIC_ACTIONS[app] ?? [], path)) {
      problems.push(`${path}: a server action outside ${guarded} and not on the public actions list`);
    } else if (isRoute && !listed(open, path)) {
      problems.push(`${path}: outside ${guarded} and not on the public list`);
    }
  }
  return { problems, seen };
}

/** Server actions, cache directives, links and unreadable files in the shared packages, which every app may import. */
function packageProblems(base = join(root, 'packages')) {
  const problems = [];
  const seen = [];
  for (const pkg of readdirSync(base, { withFileTypes: true })) {
    if (pkg.isSymbolicLink()) problems.push(`${pkg.name}: a symbolic link, which these checks cannot follow`);
    if (!pkg.isDirectory()) continue;
    for (const { path, parsed, problem } of parsedFiles(join(base, pkg.name))) {
      const at = `${pkg.name}/${path}`;
      seen.push(at);
      if (problem) problems.push(`${at}: ${problem}`);
      else if (hasActions(parsed) && !listed(PUBLIC_ACTIONS.packages, at))
        problems.push(`${at}: a server action in a shared package and not on the public actions list`);
      else for (const p of caching(parsed)) problems.push(`${at}: ${p}`);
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

test('the shared packages hold no server action and no cache directive', () => {
  const { problems, seen } = packageProblems();
  assert.deepEqual(problems, []);
  // The guards' own core code is read, so this test cannot pass by finding nothing.
  assert.ok(seen.includes('core/src/access/index.ts'));
});

// Fixtures: a file at app/o/[slug]/page.tsx of a workspace at `base`.
const base = join(root, 'apps', 'fixture');
const fixtureFile = join(base, 'app', 'o', '[slug]', 'page.tsx');
const check = (source, file = fixtureFile) => {
  const parsed = parse(source, file);
  const guardModule = join(base, 'server', 'guard');
  return [
    ...unguarded(parsed, { guard: 'requireOrgAccess', file, guardModule }),
    ...segmentConfig(parsed),
    ...caching(parsed),
  ];
};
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
    page(
      `export default async function Layout({ children, params }: { children: unknown; params: Promise<{ slug: string }> }) {\n  await requireOrgAccess((await params).slug);\n}\n`,
    ),
    page(`export async function GET(req: Request, { params }: Ctx) {\n  await requireOrgAccess(params.slug);\n}\n`),
    `import { revalidatePath } from 'next/cache';\n${guardedPage()}`,
  ];
  for (const source of sources) assert.deepEqual(check(source), [], source);
});

test('refuses every way an entry point can skip the guard or run code before it', () => {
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
    'default parameter': page(
      `export async function POST(req, ctx, _ = void remove(req)) {\n  await requireOrgAccess('a');\n}\n`,
    ),
    'default in a destructured parameter': page(
      `export default async function Page({ params = write() }) {\n  await requireOrgAccess('a');\n}\n`,
    ),
    'computed key in a parameter': page(
      `export default async function Page({ [write()]: x }) {\n  await requireOrgAccess('a');\n}\n`,
    ),
    'action with a default parameter': guardedPage(
      `async function act(fd, _ = void write(fd)) {\n  'use server';\n  await requireOrgAccess('a');\n}\n`,
    ),
    'code in the guard argument': page(
      `export async function POST(req) {\n  await requireOrgAccess(await remove(req));\n}\n`,
    ),
    'a call as the guard argument': page(
      `export async function GET(req) {\n  await requireOrgAccess(slugOf(req));\n}\n`,
    ),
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
    unstable_cache: `import { unstable_cache } from 'next/cache';\n${guardedPage()}`,
    cacheLife: `import { cacheLife, revalidatePath } from 'next/cache';\n${guardedPage()}`,
    'next/cache as a namespace': `import * as cache from 'next/cache';\n${guardedPage()}`,
    'next/cache through require': guardedPage(`const { unstable_cache } = require('next/cache');\n`),
    'next/cache through import()': guardedPage(`const cache = import('next/cache');\n`),
    'next/cache re-exported': guardedPage(`export { unstable_cache } from 'next/cache';\n`),
    'next/cache in a template import()': guardedPage('const cache = import(`next/cache`);\n'),
    'next/cache in a template require()': guardedPage('const { unstable_cache } = require(`next/cache`);\n'),
    'next/cache.js': `import { unstable_cache } from 'next/cache.js';\n${guardedPage()}`,
    "Next's internals": `import { unstable_cache } from 'next/dist/server/web/spec-extension/unstable-cache';\n${guardedPage()}`,
    'a module named at run time': guardedPage(`const m = import(name);\nconst r = require('next/' + name);\n`),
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

/** A temporary directory with `files` written into it, removed after `run`. */
function withTree(files, run) {
  const dir = mkdtempSync(join(tmpdir(), 'route-guards-'));
  try {
    for (const [path, source] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      if (typeof source === 'string') writeFileSync(join(dir, path), source);
      else symlinkSync(join(dir, source.link), join(dir, path));
    }
    run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
const pathsOf = (problems) => [...new Set(problems.map((p) => p.split(':')[0]))].sort();

test('reads the whole app: other routers, links, extensions, public config, actions and client-only files', () => {
  const files = {
    'app/layout.tsx': `export default function Root() {\n  async function act() {\n    'use server';\n  }\n}\n`,
    'app/about/layout.tsx': `export const fetchCache = 'force-cache';\nexport default function About() {}\n`,
    'app/about/list/page.tsx': `const fetchCache = 'force-cache';\nexport { fetchCache };\nexport default function P() {}\n`,
    'app/about/from/page.tsx': `export { fetchCache } from '../cfg';\nexport default function P() {}\n`,
    'app/about/all/page.tsx': `export * from '../cfg';\nexport default function P() {}\n`,
    'app/about/ok/page.tsx': `export type { Props } from '../cfg';\nexport const metadata = { title: 'x' };\nexport default function P() {}\n`,
    'app/o/[slug]/page.tsx': guardedPage(),
    'app/o/[slug]/loading.tsx': `export default async function Loading() {}\n`,
    'app/o/[slug]/error.tsx': `export default function Failed() {}\n`,
    'app/o/[slug]/opengraph-image1.tsx': `export default async function Image() {}\n`,
    'app/o/[slug]/e2e/page.tsx': `export default async function Page() {}\n`,
    'app/o/[slug]/broken/page.tsx': `export default async function Page( {\n`,
    'app/node_modules/x/page.tsx': `export default function Page() {}\n`,
    'outside/page.tsx': `export default function Page() {}\n`,
    'app/o/[slug]/linked': { link: 'outside' },
    'lib/save.ts': `'use server';\nexport async function save() {}\n`,
    'lib/act.mts': `'use server';\nexport async function act() {}\n`,
    'lib/cached.ts': `export async function load() {\n  'use cache';\n}\n`,
    'pages/index.tsx': `export default function Home() {}\n`,
    'e2e/page.tsx': `export default function NotARoute() {}\n`,
  };
  const config = {
    app: 'workspace',
    guard: 'requireOrgAccess',
    guarded: 'app/o/[slug]/',
    public: ['app/layout.tsx', 'app/about/'],
  };
  withTree(files, (app) => {
    assert.deepEqual(pathsOf(coverage(config, app).problems), [
      'app/about/all/page.tsx',
      'app/about/from/page.tsx',
      'app/about/layout.tsx',
      'app/about/list/page.tsx',
      'app/layout.tsx',
      'app/node_modules/x/page.tsx',
      'app/o/[slug]/broken/page.tsx',
      'app/o/[slug]/e2e/page.tsx',
      'app/o/[slug]/error.tsx',
      'app/o/[slug]/linked',
      'app/o/[slug]/loading.tsx',
      'app/o/[slug]/opengraph-image1.tsx',
      'lib/act.mts',
      'lib/cached.ts',
      'lib/save.ts',
      'pages/',
    ]);
  });
});

test('refuses server actions, cache directives and links in the shared packages', () => {
  const files = {
    'core/src/fine.ts': `export async function load() {\n  return 1;\n}\n`,
    'core/src/act.ts': `'use server';\nexport async function act() {}\n`,
    'core/src/inline.tsx': `export function Form() {\n  async function act() {\n    'use server';\n  }\n}\n`,
    'core/src/cached.ts': `export async function load() {\n  'use cache';\n}\n`,
    'core/node_modules/dep/act.ts': `'use server';\nexport async function act() {}\n`,
    'core/src/memo.ts': `import { unstable_cache } from 'next/cache';\nexport const load = unstable_cache(async () => 1);\n`,
    'ui/src/linked.ts': { link: 'core/src/fine.ts' },
    linked: { link: 'core' },
  };
  withTree(files, (dir) => {
    assert.deepEqual(pathsOf(packageProblems(dir).problems), [
      'core/src/act.ts',
      'core/src/cached.ts',
      'core/src/inline.tsx',
      'core/src/memo.ts',
      'linked',
      'ui/src/linked.ts',
    ]);
  });
});
