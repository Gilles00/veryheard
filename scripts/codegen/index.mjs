// `pnpm codegen` (M0.5b): writes the whole of packages/api-client from the bundled HTTP contract and the templates
// beside this file, then compiles it to dist/ (JavaScript and declarations, which the apps import). Nothing in that
// package is edited by hand (D-115, D-169). Usage: node scripts/codegen/index.mjs [--skip-bundle]. The contract is
// bundled first (`pnpm contracts:bundle`) unless --skip-bundle is given.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const TEMPLATES = join(ROOT, 'scripts', 'codegen', 'templates');
export const PACKAGE_DIR = join(ROOT, 'packages', 'api-client');
export const CONTRACT_BUNDLE = join(ROOT, 'build', 'openapi.json');

// Files the templates own, relative to the package. Everything else in the package comes from the generator, under
// src/generated/.
export const TEMPLATE_FILES = ['package.json', 'tsconfig.json', 'tsconfig.build.json', 'README.md', 'src/index.ts'];
const TSC = join(ROOT, 'node_modules', '.bin', 'tsc');

/** Generator settings. Fetch client (works in browsers, Next.js and Node); no base URL baked in (the apps pass it). */
export function generatorConfig({ input = CONTRACT_BUNDLE, packageDir = PACKAGE_DIR } = {}) {
  return {
    input,
    output: {
      path: join(packageDir, 'src', 'generated'),
      clean: true,
      // Match the repository's import style (`./x.ts`, tsconfig.base.json allowImportingTsExtensions).
      module: { extension: '.ts' },
      tsConfigPath: join(ROOT, 'tsconfig.base.json'),
      postProcess: [],
    },
    logs: { level: 'silent' },
    plugins: [{ name: '@hey-api/client-fetch', baseUrl: false }, '@hey-api/typescript', '@hey-api/sdk'],
  };
}

/** Copies the templates into the package, replacing what is there. */
export function writeTemplates(packageDir = PACKAGE_DIR) {
  for (const file of TEMPLATE_FILES) {
    const target = join(packageDir, file);
    mkdirSync(dirname(target), { recursive: true });
    cpSync(join(TEMPLATES, file), target);
  }
}

/** Removes everything in the package but node_modules, so files dropped from the templates or contract go too. */
function cleanPackage(packageDir) {
  if (!existsSync(packageDir)) return;
  for (const entry of ['src', 'dist', ...TEMPLATE_FILES.filter((file) => !file.startsWith('src/'))]) {
    rmSync(join(packageDir, entry), { recursive: true, force: true });
  }
}

export async function codegen({ skipBundle = false, input, packageDir = PACKAGE_DIR } = {}) {
  if (!skipBundle) {
    execFileSync('pnpm', ['--silent', 'contracts:bundle'], { cwd: ROOT, stdio: 'inherit' });
  }
  const { createClient } = await import('@hey-api/openapi-ts');
  cleanPackage(packageDir);
  await createClient(generatorConfig({ input, packageDir }));
  writeTemplates(packageDir);
  execFileSync(TSC, ['-p', join(packageDir, 'tsconfig.build.json')], { cwd: ROOT, stdio: 'inherit' });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await codegen({ skipBundle: process.argv.includes('--skip-bundle') });
  console.log('packages/api-client written from build/openapi.json');
}
