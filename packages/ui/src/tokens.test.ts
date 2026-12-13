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

type Doc = Record<string, Record<string, unknown>>;
const at = (t: Record<string, unknown>, group: string): Record<string, unknown> => (t as Doc)[group] ?? {};
const style = (t: Record<string, unknown>, name: string): Record<string, unknown> =>
  (at(t, 'text')[name] as Record<string, unknown> | undefined) ?? {};
const shadowOf = (t: Record<string, unknown>): Record<string, unknown> =>
  ((at(t, 'effect')['shadow/raised'] as Record<string, unknown>[] | undefined) ?? [])[0] ?? {};

describe('parseTokens refuses a malformed export', () => {
  // [case, change to a copy of tokens.json, token the error must name]
  it.each<[string, (t: Record<string, unknown>) => unknown, string]>([
    ['a lower-case colour', (t) => (at(t, 'color').black = '#1c1c1c'), 'color.black'],
    [
      'a semantic colour naming no primitive',
      (t) => (at(t, 'semantic')['bg/default'] = 'ivory'),
      'semantic.bg/default',
    ],
    ['a negative space', (t) => (at(t, 'space')['space/2'] = -2), 'space.space/2'],
    ['a radius as a string', (t) => (at(t, 'radius')['radius/sm'] = '8px'), 'radius.radius/sm'],
    ['a size that is not a number', (t) => (at(t, 'size')['size/touch'] = null), 'size.size/touch'],
    ['an unknown group', (t) => ((t as Doc).motion = {}), 'motion'],
    ['a missing group', (t) => delete (t as Doc).size, 'size'],
    ['a name with capitals', (t) => (at(t, 'space')['Space/2'] = 2), 'space.Space/2'],
    ['a text style with an unknown field', (t) => (style(t, 'body').italic = true), 'text.body'],
    ['a text style that is not an object', (t) => (at(t, 'text').body = 'Work Sans'), 'text.body'],
    ['an empty font', (t) => (style(t, 'body').font = ' '), 'text.body.font'],
    ['a font name that could break out of CSS', (t) => (style(t, 'body').font = 'Work Sans"; } *{'), 'text.body.font'],
    ['a weight outside 100–900', (t) => (style(t, 'body').weight = 950), 'text.body.weight'],
    ['a weight off the hundreds', (t) => (style(t, 'body').weight = 450), 'text.body.weight'],
    ['a line height in em', (t) => (style(t, 'body').lineHeight = '1.4em'), 'text.body.lineHeight'],
    ['a negative size', (t) => (style(t, 'body').size = -16), 'text.body.size'],
    ['letter-spacing without a unit', (t) => (style(t, 'body').letterSpacing = '0'), 'text.body.letterSpacing'],
    ['a text case other than upper', (t) => (style(t, 'web/eyebrow').textCase = 'lower'), 'text.web/eyebrow.textCase'],
    ['an effect that is not a list', (t) => (at(t, 'effect')['shadow/raised'] = {}), 'effect.shadow/raised'],
    ['an empty effect list', (t) => (at(t, 'effect')['shadow/raised'] = []), 'effect.shadow/raised'],
    [
      'an effect of unknown type',
      (t) => (at(t, 'effect')['shadow/raised'] = [{ type: 'glow' }]),
      'effect.shadow/raised[0].type',
    ],
    [
      'a background blur with extra fields',
      (t) => (at(t, 'effect')['glass/bar'] = [{ type: 'background-blur', blur: 24, colour: '#000000' }]),
      'effect.glass/bar[0]',
    ],
    ['a shadow with a non-numeric offset', (t) => (shadowOf(t).x = '0'), 'effect.shadow/raised[0]'],
    ['a shadow with a non-numeric spread', (t) => (shadowOf(t).spread = null), 'effect.shadow/raised[0]'],
    ['a shadow with a lower-case colour', (t) => (shadowOf(t).color = '#000'), 'effect.shadow/raised[0].color'],
    ['a shadow opacity above 1', (t) => (shadowOf(t).opacity = 8), 'effect.shadow/raised[0].opacity'],
    ['a shadow with an unknown field', (t) => (shadowOf(t).inset = true), 'effect.shadow/raised[0]'],
  ])('%s', (_case, mutate, path) => {
    const copy = clone();
    mutate(copy);
    expect(() => parseTokens(copy)).toThrow(TokenError);
    expect(() => parseTokens(copy)).toThrow(`Token "${path}"`);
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
