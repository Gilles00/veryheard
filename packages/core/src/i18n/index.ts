// Message catalogues (D-031: English first; every UI string in a catalogue from day one). Each web app has its own,
// `packages/core/messages/<locale>/<app>.json`, read by the app's `i18n/request.ts` through `next-intl`; an app never
// loads another app's catalogue. Other languages wait on Q-009.

export const DEFAULT_LOCALE = 'en';

/** The first requested locale the app supports (matched on the language part), else English. */
export function resolveLocale(requested: readonly string[], supported: readonly string[]): string {
  for (const tag of requested) {
    const language = tag.toLowerCase().split('-')[0];
    const match = supported.find((locale) => locale.toLowerCase() === language);
    if (match !== undefined) {
      return match;
    }
  }
  return DEFAULT_LOCALE;
}
