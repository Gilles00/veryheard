import { describe, expect, it } from 'vitest';

import { MissingEnvError, readEnv } from './index.ts';

describe('readEnv', () => {
  it('returns the named variables', () => {
    const env = readEnv(['API_URL', 'SITE_KEY'], { API_URL: 'https://api.example.test', SITE_KEY: 'pk', OTHER: 'x' });
    expect(env).toEqual({ API_URL: 'https://api.example.test', SITE_KEY: 'pk' });
    expect(Object.isFrozen(env)).toBe(true);
  });

  it('names every missing or empty variable in one error', () => {
    expect(() => readEnv(['A', 'B', 'C'], { A: 'set', B: '  ' })).toThrow(new MissingEnvError(['B', 'C']));
  });

  it('never puts a value in the error message', () => {
    try {
      readEnv(['PRESENT', 'ABSENT'], { PRESENT: 'secret-value' });
      expect.unreachable();
    } catch (error) {
      expect(String(error)).not.toContain('secret-value');
    }
  });
});
