import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { ERROR_CODES, errorMessageKey, isErrorCode } from './index.ts';

function contractErrorCodes(): string[] {
  const readme = readFileSync(new URL('../../../../docs/contracts/http/README.md', import.meta.url), 'utf8');
  const section = /^## Error codes\n([\s\S]*?)(?=^## )/m.exec(readme)?.[1] ?? '';
  return [...section.matchAll(/`([A-Z][A-Z_]+)`/g)].map((match) => match[1] ?? '');
}

describe('error codes', () => {
  it('match the HTTP contract exactly', () => {
    expect([...ERROR_CODES].sort()).toEqual([...new Set(contractErrorCodes())].sort());
  });

  it('map a known code to its catalogue key', () => {
    expect(errorMessageKey('RATE_LIMITED')).toBe('errors.RATE_LIMITED');
    expect(isErrorCode('NOT_REACHABLE')).toBe(true);
  });

  it('show an unknown or malformed code neutrally', () => {
    expect(errorMessageKey('SOMETHING_NEW')).toBe('errors.INTERNAL');
    expect(errorMessageKey(undefined)).toBe('errors.INTERNAL');
    expect(isErrorCode(42)).toBe(false);
  });
});
