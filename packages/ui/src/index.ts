// Design tokens: Figma variables → packages/ui/tokens.json → Tailwind theme and Dart theme (D-046).
// Stub: reads and checks a token document. The file itself and the Tailwind theme arrive with the Figma export
// (M0.6); its exact layout follows that export. No colour, spacing or type value is ever written here by hand.

export type TokenGroup = Readonly<Record<string, string>>;
export type Tokens = Readonly<Record<string, TokenGroup>>;

export class TokenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TokenError';
  }
}

const HEX_COLOUR = /^#[0-9A-F]{6}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Checks a token document: groups of named string values; every value in the `colour` group is `#RRGGBB`. */
export function parseTokens(input: unknown): Tokens {
  if (!isRecord(input)) {
    throw new TokenError('Tokens must be an object of groups.');
  }
  const tokens: Record<string, TokenGroup> = {};
  for (const [groupName, group] of Object.entries(input)) {
    if (!isRecord(group)) {
      throw new TokenError(`Token group "${groupName}" must be an object.`);
    }
    const values: Record<string, string> = {};
    for (const [name, value] of Object.entries(group)) {
      if (typeof value !== 'string') {
        throw new TokenError(`Token "${groupName}.${name}" must be a string.`);
      }
      if (groupName === 'colour' && !HEX_COLOUR.test(value)) {
        throw new TokenError(`Colour token "${name}" must be #RRGGBB in capitals.`);
      }
      values[name] = value;
    }
    tokens[groupName] = Object.freeze(values);
  }
  return Object.freeze(tokens);
}
