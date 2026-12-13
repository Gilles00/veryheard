// `pnpm tokens:build`: packages/ui/tokens.json (the Figma export) → packages/ui/src/theme.css (D-046).
// `--check` writes nothing and fails when the committed theme is out of date.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { parseTokens } from '../packages/ui/src/index.ts';
import { buildTheme } from '../packages/ui/src/theme.ts';

const tokensPath = fileURLToPath(new URL('../packages/ui/tokens.json', import.meta.url));
const themePath = fileURLToPath(new URL('../packages/ui/src/theme.css', import.meta.url));

/** Returns 0 when the theme is (or now is) up to date, 1 when `--check` finds it stale. */
export function run(args, { read = readFileSync, write = writeFileSync, log = console.log } = {}) {
  const css = buildTheme(parseTokens(JSON.parse(read(tokensPath, 'utf8'))));
  let current = '';
  try {
    current = read(themePath, 'utf8');
  } catch {
    // No theme yet: stale for --check, written otherwise.
  }
  if (args.includes('--check')) {
    if (current === css) {
      return 0;
    }
    log('packages/ui/src/theme.css is out of date with tokens.json. Run `pnpm tokens:build` and commit the result.');
    return 1;
  }
  if (current !== css) {
    write(themePath, css);
    log('Wrote packages/ui/src/theme.css.');
  } else {
    log('packages/ui/src/theme.css is up to date.');
  }
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = run(process.argv.slice(2));
}
