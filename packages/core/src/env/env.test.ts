import { describe, expect, it } from 'vitest';

import {
  defineEnv,
  EnvError,
  origin,
  PUBLIC_NAMES,
  publishableKey,
  sentryDsn,
  text,
  turnstileSiteKey,
  url,
} from './index.ts';

const env = defineEnv({
  server: { API_BASE_URL: origin(), SECRET: text() },
  public: { NEXT_PUBLIC_SUPABASE_URL: url(), NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: text() },
});

const valid = {
  API_BASE_URL: 'https://api.veryheard.test',
  SECRET: 'server-secret-value',
  NEXT_PUBLIC_SUPABASE_URL: 'https://project.supabase.test',
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
  PATH: '/usr/bin',
};

/** The error `run` throws; fails the test when it throws nothing. Kept outside `try` so a failed check is not caught. */
function thrown(run: () => unknown): unknown {
  let error: unknown;
  let threw = false;
  try {
    run();
  } catch (caught) {
    error = caught;
    threw = true;
  }
  expect(threw, 'expected an error').toBe(true);
  return error;
}

function problemsOf(run: () => unknown): EnvError['problems'] {
  const error = thrown(run);
  expect(error).toBeInstanceOf(EnvError);
  return (error as EnvError).problems;
}

describe('defineEnv', () => {
  it('returns the valid values, frozen, without other variables', () => {
    const parsed = env.parse(valid);
    expect(parsed).toEqual({
      server: { API_BASE_URL: valid.API_BASE_URL, SECRET: valid.SECRET },
      public: {
        NEXT_PUBLIC_SUPABASE_URL: valid.NEXT_PUBLIC_SUPABASE_URL,
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: valid.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      },
    });
    expect(Object.isFrozen(parsed)).toBe(true);
    expect(Object.isFrozen(parsed.server)).toBe(true);
    expect(Object.isFrozen(parsed.public)).toBe(true);
  });

  it('names every missing or blank variable in one error', () => {
    expect(
      problemsOf(() => env.parse({ ...valid, SECRET: undefined, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '   ' })),
    ).toEqual([
      { name: 'SECRET', reason: 'missing' },
      { name: 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', reason: 'missing' },
    ]);
  });

  it.each([
    ['https://api.veryheard.test/v1'],
    ['https://api.veryheard.test/'],
    ['https://api.veryheard.test?x=1'],
    ['https://api.veryheard.test#x'],
    ['ftp://api.veryheard.test'],
    ['not a url'],
  ])('refuses API_BASE_URL %s, which is not an origin (D-216)', (value) => {
    expect(problemsOf(() => env.parse({ ...valid, API_BASE_URL: value }))).toEqual([
      { name: 'API_BASE_URL', reason: 'invalid' },
    ]);
  });

  it('never puts a value in the error message', () => {
    const secret = 'server-secret-value';
    for (const source of [
      { ...valid, API_BASE_URL: `https://${secret}.test/path` },
      { ...valid, NEXT_PUBLIC_SUPABASE_URL: secret },
      { ...valid, NEXT_PUBLIC_STRIPE_SECRET_KEY: secret },
    ]) {
      const error = thrown(() => env.parse(source));
      expect(error).toBeInstanceOf(EnvError);
      expect(String(error)).not.toContain(secret);
      expect(JSON.stringify(error)).not.toContain(secret);
    }
  });

  it.each([['NEXT_PUBLIC_STRIPE_SECRET_KEY'], ['NEXT_PUBLIC_VERCEL_URL'], ['NEXT_PUBLIC_VERCEL_ENV']])(
    'refuses %s, outside the list, even when no schema reads it (Vercel system variables stay off)',
    (name) => {
      expect(problemsOf(() => env.parse({ ...valid, [name]: 'x' }))).toEqual([{ name, reason: 'not allowed' }]);
    },
  );

  it.each([['NEXT_PUBLIC_API_SECRET'], ['SUPABASE_SECRET_KEY'], ['DATABASE_URL']])(
    'refuses %s in a public schema when it is defined',
    (name) => {
      expect(problemsOf(() => defineEnv({ server: {}, public: { [name]: text() } }))).toEqual([
        { name, reason: 'not allowed' },
      ]);
    },
  );

  it('refuses a NEXT_PUBLIC_* name in a server schema, which would mark it public', () => {
    expect(problemsOf(() => defineEnv({ server: { NEXT_PUBLIC_SUPABASE_URL: url() }, public: {} }))).toEqual([
      { name: 'NEXT_PUBLIC_SUPABASE_URL', reason: 'not allowed' },
    ]);
  });

  it('accepts every listed public name', () => {
    const shape = Object.fromEntries(PUBLIC_NAMES.map((name) => [name, text()]));
    const source = Object.fromEntries(PUBLIC_NAMES.map((name) => [name, 'value']));
    expect(defineEnv({ server: {}, public: shape }).parse(source).public).toEqual(source);
  });
});

describe('publishableKey', () => {
  it('accepts only a publishable key, never a secret key or a legacy JWT key', () => {
    expect(publishableKey().safeParse('sb_publishable_abc123').success).toBe(true);
    // The fake secret key is built at run time, so secret scanners see no secret-shaped literal in a fake value.
    const rejected = [['sb', 'secret', 'abc123'].join('_'), 'eyJhbGciOiJIUzI1NiJ9.e30.x', '', ' '];
    for (const value of rejected) {
      expect(publishableKey().safeParse(value).success).toBe(false);
    }
  });
});

describe('turnstileSiteKey', () => {
  it("accepts Cloudflare's test site keys and a key of the same shape", () => {
    for (const key of ['1x00000000000000000000AA', '2x00000000000000000000AB', '3x00000000000000000000FF']) {
      expect(turnstileSiteKey().safeParse(key).success).toBe(true);
    }
    expect(turnstileSiteKey().safeParse('0x4AAAAAAA_example-key01').success).toBe(true);
  });

  it('refuses a secret key, a blank value and anything else', () => {
    // Cloudflare's test secret key, built at run time like the fake keys above.
    const secret = `1x${'0'.repeat(31)}AA`;
    for (const value of [
      secret,
      '',
      ' ',
      '1x00000000000000000000A',
      '1x00000000000000000000AA ',
      'xx00000000000000000000AA',
    ]) {
      expect(turnstileSiteKey().safeParse(value).success).toBe(false);
    }
  });
});

describe('sentryDsn', () => {
  const dsn = `https://${'0123456789abcdef'.repeat(2)}@o4500000000000001.ingest.us.sentry.io/4500000000000002`;

  it('accepts a US DSN, and treats unset or blank as off', () => {
    expect(sentryDsn().parse(dsn)).toBe(dsn);
    expect(sentryDsn().parse(undefined)).toBeUndefined();
    expect(sentryDsn().parse(' ')).toBeUndefined();
  });

  it('refuses another region, another host and anything else', () => {
    for (const value of [
      dsn.replace('.us.', '.de.'),
      dsn.replace('ingest.us.sentry.io', 'evil.example'),
      'sentry',
      `${dsn}/`,
    ]) {
      expect(sentryDsn().safeParse(value).success).toBe(false);
    }
  });
});
