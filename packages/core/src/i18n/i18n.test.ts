import { readdirSync, readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { DEFAULT_LOCALE, resolveLocale } from './index.ts';

describe('resolveLocale', () => {
  it('falls back to English', () => {
    expect(DEFAULT_LOCALE).toBe('en');
    expect(resolveLocale(['sw-KE', 'fr'], ['en'])).toBe('en');
    expect(resolveLocale([], ['en'])).toBe('en');
  });

  it('picks the first supported language of the requested ones', () => {
    expect(resolveLocale(['fr-FR', 'en-GB'], ['en', 'fr'])).toBe('fr');
    expect(resolveLocale(['EN-us'], ['en'])).toBe('en');
  });
});

// The keys each app uses are checked by `pnpm typecheck`: every app types next-intl's messages as its `en` catalogue
// (`global.d.ts`), so a key missing from it fails at the call site. These tests check the catalogues themselves.
const MESSAGES = new URL('../../messages/', import.meta.url);
const APPS = ['console', 'customer', 'workspace'];

/** Every leaf of a catalogue as [dotted key, value]; an empty namespace counts as a leaf, so it fails as not text. */
function leaves(node: unknown, prefix: string): [string, unknown][] {
  if (typeof node !== 'object' || node === null || Array.isArray(node) || Object.keys(node).length === 0) {
    return [[prefix, node]];
  }
  return Object.entries(node).flatMap(([key, value]) => leaves(value, prefix === '' ? key : `${prefix}.${key}`));
}

function catalogue(locale: string, app: string): [string, unknown][] {
  return leaves(JSON.parse(readFileSync(new URL(`${locale}/${app}.json`, MESSAGES), 'utf8')), '');
}

const keys = (entries: [string, unknown][]) => entries.map(([key]) => key).sort();

const locales = readdirSync(MESSAGES, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

describe('message catalogues (D-031)', () => {
  it('start with English', () => {
    expect(locales).toContain(DEFAULT_LOCALE);
  });

  for (const locale of locales) {
    it(`${locale} has one catalogue per web app and nothing else`, () => {
      expect(readdirSync(new URL(`${locale}/`, MESSAGES)).sort()).toEqual(APPS.map((app) => `${app}.json`));
    });

    for (const app of APPS) {
      it(`${locale}/${app}.json holds only non-blank strings`, () => {
        const entries = catalogue(locale, app);
        expect(entries.length).toBeGreaterThan(0);
        for (const [key, value] of entries) {
          expect(typeof value === 'string' && value.trim() !== '', `${locale}/${app}.json › ${key}`).toBe(true);
        }
      });

      it(`${locale}/${app}.json has the same keys as English`, () => {
        expect(keys(catalogue(locale, app))).toEqual(keys(catalogue(DEFAULT_LOCALE, app)));
      });
    }
  }
});
