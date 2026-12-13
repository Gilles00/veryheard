import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

import { compile } from 'tailwindcss';
import { describe, expect, it } from 'vitest';

import { parseTokens } from './index.ts';
import { buildTheme } from './theme.ts';

const exported: unknown = JSON.parse(readFileSync(new URL('../tokens.json', import.meta.url), 'utf8'));
const committed = readFileSync(new URL('theme.css', import.meta.url), 'utf8');
const tailwindDir = dirname(createRequire(import.meta.url).resolve('tailwindcss/package.json'));

/** Compiles Tailwind's theme and utilities with our theme after them, as an app's CSS does. */
async function utilities(theme: string, candidates: string[]): Promise<string> {
  const compiler = await compile(`@import "tailwindcss/theme.css";\n@import "tailwindcss/utilities.css";\n${theme}`, {
    base: tailwindDir,
    loadStylesheet: (id: string, base: string) => {
      const path = join(tailwindDir, id.replace(/^tailwindcss\//, ''));
      return Promise.resolve({ path, base, content: readFileSync(path, 'utf8') });
    },
  });
  return compiler.build(candidates);
}

function withValue(path: [string, string], value: unknown): unknown {
  const copy = structuredClone(exported) as Record<string, Record<string, unknown>>;
  const group = copy[path[0]];
  if (group !== undefined) {
    group[path[1]] = value;
  }
  return copy;
}

describe('theme.css', () => {
  it('is what `pnpm tokens:build` makes from tokens.json (run it and commit when this fails)', () => {
    expect(committed).toBe(buildTheme(parseTokens(exported)));
  });

  it('gives the same bytes for the same tokens', () => {
    expect(buildTheme(parseTokens(exported))).toBe(buildTheme(parseTokens(structuredClone(exported))));
  });

  it('changes only the one variable when one value in tokens.json changes', () => {
    const before = buildTheme(parseTokens(exported)).split('\n');
    const after = buildTheme(parseTokens(withValue(['color', 'gray/500'], '#747474'))).split('\n');
    const changed = after.filter((line, index) => line !== before[index]);
    expect(changed).toEqual(['  --color-text-secondary: #747474; /* gray/500 */']);
  });
});

describe('the Tailwind theme', () => {
  it('has the token utilities', async () => {
    const css = await utilities(committed, [
      'bg-bg-default',
      'text-text-primary',
      'border-border-input',
      'p-16',
      'gap-6',
      'size-touch',
      'h-control',
      'rounded-md',
      'rounded-sheet',
      'shadow-raised',
      'glass-bar',
      'type-title',
      'type-web-eyebrow',
    ]);
    expect(css).toMatch(/\.bg-bg-default\s*\{\s*background-color: var\(--color-bg-default\)/);
    expect(css).toMatch(/\.p-16\s*\{\s*padding: var\(--spacing-16\)/);
    expect(css).toMatch(/\.size-touch\s*\{[^}]*var\(--spacing-touch\)/);
    expect(css).toMatch(/\.rounded-md\s*\{\s*border-radius: var\(--radius-md\)/);
    expect(css).toMatch(/\.glass-bar\s*\{[^}]*backdrop-filter: blur\(24px\)/);
    expect(css).toMatch(
      /\.type-title\s*\{[^}]*font-size: 1\.375rem;[^}]*line-height: 1\.75rem;[^}]*letter-spacing: -0\.005em/,
    );
    expect(css).toMatch(/\.type-web-eyebrow\s*\{[^}]*text-transform: uppercase/);
    for (const name of [
      'text-text-primary',
      'border-border-input',
      'gap-6',
      'h-control',
      'rounded-sheet',
      'shadow-raised',
    ]) {
      expect(css, name).toContain(`.${name}`);
    }
  });

  it("has none of Tailwind's default palette, type scale, radii or shadows", async () => {
    const defaults = [
      'bg-red-500',
      'text-gray-900',
      'bg-black',
      'text-sm',
      'font-bold',
      'tracking-tight',
      'leading-tight',
      'rounded-xl',
      'shadow-md',
      'p-3',
      'font-sans',
    ];
    const css = await utilities(committed, defaults);
    for (const name of defaults) {
      expect(css, name).not.toContain(`.${name}`);
    }
  });

  it('has no utility for a primitive colour, only for semantic ones', async () => {
    const css = await utilities(committed, ['bg-gray-50', 'text-blue-600', 'bg-white']);
    expect(css).not.toMatch(/\.(bg|text)-/);
  });
});
