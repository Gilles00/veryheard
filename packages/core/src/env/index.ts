// Start-up configuration check for the web apps (docs/architecture/environments-and-config.md §3–4, D-216).
// Each app defines one server schema and one public schema; `parse` validates the environment once at start-up and
// fails fast. Errors name variables and say why, but never show a value: values may be secrets.
import { z } from 'zod';

import { SENTRY_DSN } from '../observability/index.ts';

/** The only `NEXT_PUBLIC_*` names (D-216). Next inlines these into browser code, so nothing secret may use one. */
export const PUBLIC_NAMES = [
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  'NEXT_PUBLIC_TURNSTILE_SITE_KEY',
  'NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY',
  'NEXT_PUBLIC_SENTRY_DSN',
  'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY',
  'NEXT_PUBLIC_VAPID_PUBLIC_KEY',
] as const;

type PublicName = (typeof PUBLIC_NAMES)[number];
type Reason = 'missing' | 'invalid' | 'not allowed';

export class EnvError extends Error {
  readonly problems: readonly { readonly name: string; readonly reason: Reason }[];

  constructor(problems: readonly { readonly name: string; readonly reason: Reason }[]) {
    super(`Invalid environment: ${problems.map((p) => `${p.name} (${p.reason})`).join(', ')}`);
    this.name = 'EnvError';
    this.problems = problems;
  }
}

/** Treats an empty or blank value as missing, so `NAME=` in an env file fails like an absent `NAME`. */
function required<T extends z.ZodType>(schema: T) {
  return z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), schema);
}

/** A non-empty string. */
export const text = () => required(z.string());

/** An `https://` (or, for local runs, `http://`) URL. */
export const url = () => required(z.url({ protocol: /^https?$/ }));

/** An origin with no path, query, fragment or trailing slash, such as `API_BASE_URL` (D-216). */
export const origin = () =>
  required(z.url({ protocol: /^https?$/ }).refine((v) => URL.canParse(v) && new URL(v).origin === v));

/**
 * A Supabase publishable key (`sb_publishable_…`, D-128). Anything else is refused, so a secret key can never sit in a
 * `NEXT_PUBLIC_*` variable, which Next inlines into browser code.
 */
export const publishableKey = () => required(z.string().startsWith('sb_publishable_'));

/**
 * A Cloudflare Turnstile site key (D-120, D-226): a digit, `x`, then 22 letters, digits, `_` or `-`, like Cloudflare's
 * test key `1x00000000000000000000AA`. A secret key (35 characters) is refused, so it never reaches a `NEXT_PUBLIC_*`
 * variable. An app's schema reads it from the release in which one of its pages renders a widget.
 */
export const turnstileSiteKey = () => required(z.string().regex(/^[0-9]x[A-Za-z0-9_-]{22}$/));

/**
 * An optional Sentry DSN on the US ingest host (D-182, D-233). Unset or blank turns Sentry off; a DSN for another region
 * or host is refused.
 */
export const sentryDsn = () =>
  z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.string().regex(SENTRY_DSN).optional(),
  );

type Shape = Record<string, z.ZodType>;
type Parsed<S extends Shape> = Readonly<{ [K in keyof S]: z.output<S[K]> }>;

export interface EnvSchemas<Server extends Shape, Public extends Shape> {
  server: Server;
  public: Public;
}

export interface Env<Server extends Shape, Public extends Shape> {
  /** Validates `source` (by default `process.env`) and returns frozen values, or throws one `EnvError`. */
  parse(source?: Readonly<Record<string, string | undefined>>): Readonly<{
    server: Parsed<Server>;
    public: Parsed<Public>;
  }>;
}

function isPublicName(name: string): name is PublicName {
  return (PUBLIC_NAMES as readonly string[]).includes(name);
}

function check<S extends Shape>(shape: S, source: Readonly<Record<string, string | undefined>>) {
  const result = z.object(shape).safeParse(source);
  if (result.success) return { data: Object.freeze(result.data) as Parsed<S>, problems: [] };
  const names = [...new Set(result.error.issues.map((issue) => String(issue.path[0])))];
  const problems = names.map((name) => ({
    name,
    reason: (source[name] ?? '').trim() === '' ? ('missing' as const) : ('invalid' as const),
  }));
  return { data: undefined, problems };
}

/** Defines an app's environment. Refuses, when defined, a public name outside the list or a server `NEXT_PUBLIC_*`. */
export function defineEnv<Server extends Shape, Public extends Shape>(
  schemas: EnvSchemas<Server, Public>,
): Env<Server, Public> {
  const misplaced = [
    ...Object.keys(schemas.public).filter((name) => !isPublicName(name)),
    ...Object.keys(schemas.server).filter((name) => name.startsWith('NEXT_PUBLIC_')),
  ];
  if (misplaced.length > 0) throw new EnvError(misplaced.map((name) => ({ name, reason: 'not allowed' })));

  return {
    parse(source = process.env) {
      const unknown = Object.keys(source)
        .filter((name) => name.startsWith('NEXT_PUBLIC_') && !isPublicName(name))
        .map((name) => ({ name, reason: 'not allowed' as const }));
      const server = check(schemas.server, source);
      const pub = check(schemas.public, source);
      const problems = [...unknown, ...server.problems, ...pub.problems];
      if (problems.length > 0 || !server.data || !pub.data) throw new EnvError(problems);
      return Object.freeze({ server: server.data, public: pub.data });
    },
  };
}
