// `/.well-known/security.txt` (RFC 9116; work item M0.9c), served by the customer and workspace apps from this text and
// by the API from the same text in `apps/api/veryheard/core/security_txt.py` (`scripts/security-txt.test.mjs` keeps the
// two equal). Renew `Expires` before it comes within 30 days: `docs/delivery/runbooks/observability.md` › Renewals.

/** When the file stops being valid; RFC 9116 asks for less than a year ahead. */
export const SECURITY_TXT_EXPIRES = '2027-12-01T00:00:00.000Z';

/** Days before `Expires` from which the file counts as due for renewal. */
export const SECURITY_TXT_RENEW_DAYS = 30;

export const SECURITY_TXT = [
  'Contact: mailto:security@veryheard.com',
  `Expires: ${SECURITY_TXT_EXPIRES}`,
  'Preferred-Languages: en',
  'Canonical: https://veryheard.com/.well-known/security.txt',
  'Canonical: https://work.veryheard.com/.well-known/security.txt',
  'Canonical: https://api.veryheard.com/.well-known/security.txt',
  '',
].join('\n');

/** True when `now` is within the renewal window of `Expires`, or past it. */
export function securityTxtDueForRenewal(now: Date): boolean {
  const renewFrom = Date.parse(SECURITY_TXT_EXPIRES) - SECURITY_TXT_RENEW_DAYS * 24 * 60 * 60 * 1000;
  return now.getTime() >= renewFrom;
}

/** The response for a `GET /.well-known/security.txt` route handler. */
export function securityTxtResponse(): Response {
  return new Response(SECURITY_TXT, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
