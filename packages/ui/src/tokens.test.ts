import { describe, expect, it } from 'vitest';

import { TokenError, parseTokens } from './index.ts';

// Two values from docs/design/foundations/tokens.md, standing in for the Figma export.
const fixture = { colour: { black: '#1C1C1C', white: '#FFFFFF' } };

describe('parseTokens', () => {
  it('reads groups of named values', () => {
    const tokens = parseTokens(fixture);
    expect(tokens).toEqual(fixture);
    expect(Object.isFrozen(tokens.colour)).toBe(true);
  });

  it('refuses a colour that is not #RRGGBB', () => {
    expect(() => parseTokens({ colour: { black: 'black' } })).toThrow(TokenError);
    expect(() => parseTokens({ colour: { black: '#1c1c1c' } })).toThrow(TokenError);
  });

  it('refuses a document that is not groups of strings', () => {
    expect(() => parseTokens([])).toThrow(TokenError);
    expect(() => parseTokens({ colour: ['#1C1C1C'] })).toThrow(TokenError);
    expect(() => parseTokens({ space: { s1: 4 } })).toThrow(TokenError);
  });
});
