import { describe, expect, it } from 'vitest';

import fixtures from './fixtures.json' with { type: 'json' };
import { formatCaseNumber } from './index.ts';

describe('formatCaseNumber', () => {
  it.each(fixtures.caseNumber)('formats $prefix $number as $expected', ({ prefix, number, expected }) => {
    expect(formatCaseNumber(prefix, number)).toBe(expected);
  });

  it('refuses a case number without its prefix', () => {
    expect(() => formatCaseNumber('', 1042)).toThrow(RangeError);
    expect(() => formatCaseNumber('F', 1042)).toThrow(RangeError);
    expect(() => formatCaseNumber('fwm', 1042)).toThrow(RangeError);
    expect(() => formatCaseNumber('FERNW', 1042)).toThrow(RangeError);
  });

  it('refuses a number that is not a positive whole number', () => {
    expect(() => formatCaseNumber('FWM', 0)).toThrow(RangeError);
    expect(() => formatCaseNumber('FWM', 1.5)).toThrow(RangeError);
  });
});
