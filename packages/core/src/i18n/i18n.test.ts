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
