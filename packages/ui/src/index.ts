// Design tokens: Figma variables → packages/ui/tokens.json → Tailwind theme (D-046; the Dart theme joins in M25).
// `tokens.json` is the Figma export (variables and styles under their Figma names); this module checks it. No
// colour, spacing or type value is ever written in code by hand.

export interface TextStyle {
  readonly font: string;
  readonly weight: number;
  /** px */
  readonly size: number;
  /** px, a percentage of the size (`"115%"`), or `"auto"` (the font's own) */
  readonly lineHeight: number | `${number}%` | 'auto';
  /** `"-1%"` (of the size) or `"-0.5px"` */
  readonly letterSpacing: `${number}%` | `${number}px`;
  readonly textCase?: 'upper';
}

export type Effect =
  | {
      readonly type: 'drop-shadow';
      readonly x: number;
      readonly y: number;
      readonly blur: number;
      readonly spread: number;
      readonly color: string;
      readonly opacity: number;
    }
  | { readonly type: 'background-blur'; readonly blur: number };

export interface Tokens {
  /** Figma collection Primitives: name → `#RRGGBB` */
  readonly color: Readonly<Record<string, string>>;
  /** Figma collection Semantic (mode Light): name → a primitive's name */
  readonly semantic: Readonly<Record<string, string>>;
  /** Figma collections Space, Radius and Size: name → px */
  readonly space: Readonly<Record<string, number>>;
  readonly radius: Readonly<Record<string, number>>;
  readonly size: Readonly<Record<string, number>>;
  /** App and website text styles (`canvas/*`, `poster/*` and other canvas-only styles are not exported) */
  readonly text: Readonly<Record<string, TextStyle>>;
  readonly effect: Readonly<Record<string, readonly Effect[]>>;
}

export class TokenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TokenError';
  }
}

const HEX_COLOUR = /^#[0-9A-F]{6}$/;
const NAME = /^[a-z0-9]+(?:[-/][a-z0-9]+)*$/;
// Font families are written into CSS, so only letters, digits and single spaces.
const FONT = /^[A-Za-z0-9]+(?: [A-Za-z0-9]+)*$/;
const PERCENT = /^-?\d+(?:\.\d+)?%$/;
const PX = /^-?\d+(?:\.\d+)?px$/;
const GROUPS = ['color', 'semantic', 'space', 'radius', 'size', 'text', 'effect'] as const;

type Json = Record<string, unknown>;

function isRecord(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function fail(path: string, rule: string): never {
  // Names the token and the rule, never the value.
  throw new TokenError(`Token "${path}" ${rule}.`);
}

function group(input: Json, name: string): Json {
  const value = input[name];
  if (!isRecord(value)) {
    fail(name, 'must be an object of named tokens');
  }
  for (const key of Object.keys(value)) {
    if (!NAME.test(key)) {
      fail(`${name}.${key}`, 'must be a lower-case Figma name (a-z, 0-9, "-" and "/")');
    }
  }
  return value;
}

function nonNegative(path: string, value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    fail(path, 'must be a number of px, 0 or more');
  }
  return value;
}

function pxGroup(input: Json, name: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [key, value] of Object.entries(group(input, name))) {
    out[key] = nonNegative(`${name}.${key}`, value);
  }
  return out;
}

function textStyle(path: string, value: unknown): TextStyle {
  if (!isRecord(value)) {
    fail(path, 'must be a text style object');
  }
  const { font, weight, size, lineHeight, letterSpacing, textCase, ...rest } = value;
  if (Object.keys(rest).length > 0) {
    fail(path, 'has unknown fields');
  }
  if (typeof font !== 'string' || !FONT.test(font)) {
    fail(`${path}.font`, 'must name a font family (letters, digits and single spaces)');
  }
  if (typeof weight !== 'number' || !Number.isInteger(weight) || weight < 100 || weight > 900 || weight % 100 !== 0) {
    fail(`${path}.weight`, 'must be 100, 200, … 900');
  }
  const style: { -readonly [K in keyof TextStyle]: TextStyle[K] } = {
    font,
    weight,
    size: nonNegative(`${path}.size`, size),
    lineHeight:
      lineHeight === 'auto'
        ? 'auto'
        : typeof lineHeight === 'string' && PERCENT.test(lineHeight)
          ? (lineHeight as `${number}%`)
          : nonNegative(`${path}.lineHeight`, lineHeight),
    letterSpacing:
      typeof letterSpacing === 'string' && (PERCENT.test(letterSpacing) || PX.test(letterSpacing))
        ? (letterSpacing as TextStyle['letterSpacing'])
        : fail(`${path}.letterSpacing`, 'must be a percentage or px, like "-1%" or "-0.5px"'),
  };
  if (textCase !== undefined) {
    if (textCase !== 'upper') {
      fail(`${path}.textCase`, 'must be "upper" when present');
    }
    style.textCase = textCase;
  }
  return style;
}

function effect(path: string, value: unknown): Effect {
  if (!isRecord(value)) {
    fail(path, 'must be an effect object');
  }
  if (value.type === 'background-blur') {
    if (Object.keys(value).length !== 2) {
      fail(path, 'has unknown fields');
    }
    return { type: 'background-blur', blur: nonNegative(`${path}.blur`, value.blur) };
  }
  if (value.type !== 'drop-shadow') {
    fail(`${path}.type`, 'must be "drop-shadow" or "background-blur"');
  }
  const { x, y, blur, spread, color, opacity, ...rest } = value;
  if (Object.keys(rest).length !== 1) {
    fail(path, 'has unknown fields');
  }
  if (typeof x !== 'number' || typeof y !== 'number' || typeof spread !== 'number') {
    fail(path, 'needs numeric x, y and spread');
  }
  if (typeof color !== 'string' || !HEX_COLOUR.test(color)) {
    fail(`${path}.color`, 'must be #RRGGBB in capitals');
  }
  if (typeof opacity !== 'number' || opacity < 0 || opacity > 1) {
    fail(`${path}.opacity`, 'must be between 0 and 1');
  }
  return { type: 'drop-shadow', x, y, blur: nonNegative(`${path}.blur`, blur), spread, color, opacity };
}

/** Checks the Figma export and returns it frozen; throws a TokenError naming the first bad token. */
export function parseTokens(input: unknown): Tokens {
  if (!isRecord(input)) {
    throw new TokenError('Tokens must be an object of groups.');
  }
  for (const key of Object.keys(input)) {
    if (key !== '$meta' && !(GROUPS as readonly string[]).includes(key)) {
      fail(key, `is not a known group (${GROUPS.join(', ')})`);
    }
  }

  const color: Record<string, string> = {};
  for (const [key, value] of Object.entries(group(input, 'color'))) {
    if (typeof value !== 'string' || !HEX_COLOUR.test(value)) {
      fail(`color.${key}`, 'must be #RRGGBB in capitals');
    }
    color[key] = value;
  }

  const semantic: Record<string, string> = {};
  for (const [key, value] of Object.entries(group(input, 'semantic'))) {
    if (typeof value !== 'string' || !Object.hasOwn(color, value)) {
      fail(`semantic.${key}`, 'must name a colour in the color group');
    }
    semantic[key] = value;
  }

  const text: Record<string, TextStyle> = {};
  for (const [key, value] of Object.entries(group(input, 'text'))) {
    text[key] = Object.freeze(textStyle(`text.${key}`, value));
  }

  const effects: Record<string, readonly Effect[]> = {};
  for (const [key, value] of Object.entries(group(input, 'effect'))) {
    if (!Array.isArray(value) || value.length === 0) {
      fail(`effect.${key}`, 'must be a list of effects');
    }
    effects[key] = Object.freeze(
      value.map((item, index) => Object.freeze(effect(`effect.${key}[${String(index)}]`, item))),
    );
  }

  return Object.freeze({
    color: Object.freeze(color),
    semantic: Object.freeze(semantic),
    space: Object.freeze(pxGroup(input, 'space')),
    radius: Object.freeze(pxGroup(input, 'radius')),
    size: Object.freeze(pxGroup(input, 'size')),
    text: Object.freeze(text),
    effect: Object.freeze(effects),
  });
}
