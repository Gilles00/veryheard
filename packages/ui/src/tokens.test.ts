import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { TokenError, parseTokens, type Tokens } from './index.ts';

const root = new URL('../../../', import.meta.url);
const exported: unknown = JSON.parse(readFileSync(new URL('packages/ui/tokens.json', root), 'utf8'));
const doc = readFileSync(new URL('docs/design/foundations/tokens.md', root), 'utf8');
const tokens = parseTokens(exported);

/** Table rows of tokens.md whose first cell is a code span: [name, ...other cells]. */
function rows(): string[][] {
  return doc
    .split('\n')
    .filter((line) => line.startsWith('| `'))
    .map((line) =>
      line
        .slice(1, -1)
        .split('|')
        .map((cell) => cell.trim().replaceAll('`', '').replaceAll('−', '-')),
    );
}

/** A colour name in tokens.md (`gray-50`, `verified-fg`) resolved through tokens.json. */
function colourOf(t: Tokens, name: string): string | undefined {
  const primitive = t.color[name.replace('-', '/')];
  if (primitive !== undefined) {
    return primitive;
  }
  const alias = t.semantic[`status/${name.replace('-', '/')}`];
  return alias === undefined ? undefined : t.color[alias];
}

function clone(): Record<string, unknown> {
  return structuredClone(exported) as Record<string, unknown>;
}

function bodyStyle(t: Record<string, unknown>): Record<string, unknown> {
  return (t.text as Record<string, Record<string, unknown>>).body ?? {};
}

describe('tokens.json (the Figma export)', () => {
  it('parses and is frozen', () => {
    expect(Object.isFrozen(tokens)).toBe(true);
    expect(Object.isFrozen(tokens.color)).toBe(true);
    expect(Object.isFrozen(tokens.text.body)).toBe(true);
  });

  it('has every colour of tokens.md with the same value', () => {
    const colourRows = rows().filter((cells) => cells[1]?.startsWith('#'));
    expect(colourRows.length).toBeGreaterThan(10);
    for (const [names = '', values = ''] of colourRows) {
      const nameList = names.split(' / ');
      const valueList = values.split(' / ');
      nameList.forEach((name, index) => {
        expect(colourOf(tokens, name), name).toBe(valueList[index]);
      });
    }
  });

  it('has every text style of tokens.md, and tokens.md lists every exported one', () => {
    const textRows = rows().filter((cells) => /Bricolage|Work Sans/.test(cells[1] ?? ''));
    const documented = new Set<string>();
    for (const [name = '', font, sizes = '', weights = ''] of textRows) {
      documented.add(name);
      const style = tokens.text[name];
      expect(style, name).toBeDefined();
      if (style === undefined) {
        continue;
      }
      expect(style.font, name).toBe(font);
      const [size, rest] = sizes.split(' / ');
      expect(style.size, name).toBe(Number(size));
      const [lineHeight, tracking] = (rest ?? '').split(',').map((part) => part.trim().split(' ')[0]);
      expect(String(style.lineHeight), name).toBe(lineHeight);
      // No tracking in the doc means none in Figma.
      expect(style.letterSpacing.replace(/^0px$/, '0%'), name).toBe(tracking ?? '0%');
      expect(style.weight, name).toBe(Number(weights.split(',')[0]));
    }
    expect([...documented].sort()).toEqual(Object.keys(tokens.text).sort());
  });

  it('has the spacing scale of tokens.md', () => {
    const line = /Spacing scale \(px \/ dp\): ([\d, ]+)/.exec(doc)?.[1];
    expect(line).toBeDefined();
    const scale = (line ?? '').split(',').map((step) => Number(step.trim()));
    expect(Object.values(tokens.space).sort((a, b) => a - b)).toEqual(scale.sort((a, b) => a - b));
  });

  it('has every radius of tokens.md with the same value', () => {
    const line = doc.split('\n').find((text) => text.startsWith('- Radius:')) ?? '';
    const pairs = [...line.matchAll(/`radius-([a-z]+)` (\d+)/g)];
    expect(pairs.length).toBeGreaterThan(3);
    for (const [, name = '', value] of pairs) {
      expect(tokens.radius[`radius/${name}`], `radius-${name}`).toBe(Number(value));
    }
  });
});

describe('parseTokens refuses a malformed export', () => {
  it.each([
    ['a lower-case colour', (t: Record<string, unknown>) => ((t.color as Record<string, unknown>).black = '#1c1c1c')],
    [
      'a semantic colour naming no primitive',
      (t: Record<string, unknown>) => ((t.semantic as Record<string, unknown>)['bg/default'] = 'ivory'),
    ],
    ['a negative space', (t: Record<string, unknown>) => ((t.space as Record<string, unknown>)['space/2'] = -2)],
    [
      'a radius as a string',
      (t: Record<string, unknown>) => ((t.radius as Record<string, unknown>)['radius/sm'] = '8px'),
    ],
    ['an unknown group', (t: Record<string, unknown>) => (t.motion = {})],
    ['a missing group', (t: Record<string, unknown>) => delete t.size],
    ['a name with capitals', (t: Record<string, unknown>) => ((t.space as Record<string, unknown>)['Space/2'] = 2)],
    ['a text style with an unknown field', (t: Record<string, unknown>) => (bodyStyle(t).italic = true)],
    ['letter-spacing without a unit', (t: Record<string, unknown>) => (bodyStyle(t).letterSpacing = '0')],
    [
      'an effect of unknown type',
      (t: Record<string, unknown>) => ((t.effect as Record<string, unknown>)['shadow/raised'] = [{ type: 'glow' }]),
    ],
  ])('%s', (_case, mutate) => {
    const copy = clone();
    mutate(copy);
    expect(() => parseTokens(copy)).toThrow(TokenError);
  });

  it('names the token and never shows its value', () => {
    const copy = clone();
    (copy.color as Record<string, unknown>).black = 'secret-looking-value';
    expect(() => parseTokens(copy)).toThrow(/"color\.black"/);
    expect(() => parseTokens(copy)).not.toThrow(/secret-looking-value/);
  });

  it('refuses a document that is not an object', () => {
    expect(() => parseTokens([])).toThrow(TokenError);
    expect(() => parseTokens(null)).toThrow(TokenError);
  });
});
