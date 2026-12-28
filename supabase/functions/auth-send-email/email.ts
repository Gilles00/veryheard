// The code emails of D-232, built from Supabase Auth's Send Email Hook payload (verified before this runs). Text only:
// no HTML, images or links, so nothing can track it. English only (Q-009); no expiry is stated until M1.3c sets one.

export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
}

export const CODE_ACTIONS = ['signup', 'email', 'magiclink', 'reauthentication', 'email_change'] as const;
export type CodeAction = (typeof CODE_ACTIONS)[number];

const SUBJECT = 'Your Veryheard code';
const CODE = /^[0-9]{6,10}$/;
const ADDRESS = /^[^\s@]{1,64}@[^\s@]{1,253}$/;

export function codeText(code: string): string {
  return [
    `Your code is ${code}.`,
    '',
    'Enter it in Veryheard to continue.',
    '',
    "If you didn't ask for this code, you can ignore this email; someone may have typed your address by mistake.",
    '',
    'Veryheard',
    '',
  ].join('\n');
}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function email(to: unknown, code: unknown): OutgoingEmail | null {
  if (typeof to !== 'string' || !ADDRESS.test(to) || to.length > 254) return null;
  if (typeof code !== 'string' || !CODE.test(code)) return null;
  return { to, subject: SUBJECT, text: codeText(code) };
}

// Returns the action and the emails to send, or null for a payload that is not the hook's shape or not a code email.
export function codeEmails(payload: unknown): { action: CodeAction; emails: OutgoingEmail[] } | null {
  const user = record(record(payload)?.user);
  const data = record(record(payload)?.email_data);
  if (user === null || data === null) return null;
  const action = CODE_ACTIONS.find((a) => a === data.email_action_type);
  if (action === undefined) return null;

  let emails: Array<OutgoingEmail | null>;
  if (action !== 'email_change') {
    emails = [email(user.email, data.token)];
  } else if (data.token_new !== undefined && data.token_new !== '') {
    // Secure email change: the current address confirms with `token`, the new one with `token_new` (Supabase's
    // field names are crossed for backward compatibility).
    emails = [email(user.email, data.token), email(user.new_email, data.token_new)];
  } else {
    emails = [email(user.new_email, data.token)];
  }
  return emails.every((e) => e !== null) ? { action, emails: emails as OutgoingEmail[] } : null;
}
