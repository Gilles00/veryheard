// API error codes → message-catalogue keys (docs/design/foundations/copy-and-formats.md › Error copy).
// Stub: the English copy arrives with the catalogues (M0.6), and the code list moves to the generated client's
// `ErrorCode` once M0.5 generates it. Until then the test keeps this list equal to docs/contracts/http/README.md.

export const ERROR_CODES = [
  'NOT_AUTHENTICATED',
  'AUTH_REQUIRED',
  'ACCOUNT_INACTIVE',
  'ORG_INACTIVE',
  'NOT_MEMBER',
  'FORBIDDEN',
  'MFA_REQUIRED',
  'GRANT_REQUIRED',
  'BLOCKED',
  'TURNSTILE_FAILED',
  'PLAN_LIMIT',
  'PAYMENT_REQUIRED',
  'NOT_FOUND',
  'LINK_EXPIRED',
  'INVALID_STATE',
  'CONFLICT',
  'IN_USE',
  'ALREADY_CLAIMED',
  'NOT_REACHABLE',
  'WINDOW_CLOSED',
  'CHANNEL_WINDOW_CLOSED',
  'VALIDATION_FAILED',
  'CODE_INVALID',
  'IDEMPOTENCY_MISMATCH',
  'EMAIL_MISMATCH',
  'EMAIL_NOT_VERIFIED',
  'LAST_OWNER',
  'LAST_REQUIRED_METHOD',
  'RECOVERY_LOCKED',
  'AI_KEY_REJECTED',
  'RATE_LIMITED',
  'AI_UNAVAILABLE',
  'UPSTREAM_UNAVAILABLE',
  'INTERNAL',
  'BAD_REQUEST',
  'METHOD_NOT_ALLOWED',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

const known: ReadonlySet<string> = new Set(ERROR_CODES);

export function isErrorCode(code: unknown): code is ErrorCode {
  return typeof code === 'string' && known.has(code);
}

/**
 * The catalogue key for an API error code. A code this client does not know yet (a newer API) is shown with the
 * generic `INTERNAL` message, never as raw text (contracts/http/README.md › Versioning: unknown values shown neutrally).
 */
export function errorMessageKey(code: unknown): `errors.${ErrorCode}` {
  return `errors.${isErrorCode(code) ? code : 'INTERNAL'}`;
}
