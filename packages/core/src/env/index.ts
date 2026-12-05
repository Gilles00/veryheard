// Start-up configuration check (docs/architecture/environments-and-config.md › Configuration rules).
// Stub: M0.6 replaces this with a Zod schema per app. It already fails fast and never echoes a value.

export class MissingEnvError extends Error {
  readonly missing: readonly string[];

  constructor(missing: readonly string[]) {
    super(`Missing environment variables: ${missing.join(', ')}`);
    this.name = 'MissingEnvError';
    this.missing = missing;
  }
}

/** Returns the named variables, or throws one error that names (never shows) every missing or empty one. */
export function readEnv<const Name extends string>(
  names: readonly Name[],
  source: Readonly<Record<string, string | undefined>>,
): Readonly<Record<Name, string>> {
  const values: Partial<Record<Name, string>> = {};
  const missing: Name[] = [];
  for (const name of names) {
    const value = source[name];
    if (value === undefined || value.trim() === '') {
      missing.push(name);
    } else {
      values[name] = value;
    }
  }
  if (missing.length > 0) {
    throw new MissingEnvError(missing);
  }
  return Object.freeze(values as Record<Name, string>);
}
