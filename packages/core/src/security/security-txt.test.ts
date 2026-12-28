import { describe, expect, it } from 'vitest';

import { SECURITY_TXT, SECURITY_TXT_EXPIRES, securityTxtDueForRenewal, securityTxtResponse } from './security-txt.ts';

function fields(text: string): [string, string][] {
  return text
    .split('\n')
    .filter((line) => line !== '' && !line.startsWith('#'))
    .map((line) => {
      const at = line.indexOf(': ');
      return [line.slice(0, at), line.slice(at + 2)];
    });
}

describe('SECURITY_TXT (RFC 9116)', () => {
  it('has exactly one Contact, Expires and Preferred-Languages, and a Canonical per host', () => {
    const all = fields(SECURITY_TXT);
    const values = (name: string) => all.filter(([key]) => key === name).map(([, value]) => value);
    expect(values('Contact')).toEqual(['mailto:security@veryheard.com']);
    expect(values('Expires')).toEqual([SECURITY_TXT_EXPIRES]);
    expect(values('Preferred-Languages')).toEqual(['en']);
    expect(values('Canonical')).toEqual(
      ['veryheard.com', 'work.veryheard.com', 'api.veryheard.com'].map(
        (host) => `https://${host}/.well-known/security.txt`,
      ),
    );
    expect(all.map(([key]) => key).every((key) => /^[A-Za-z-]+$/.test(key))).toBe(true);
  });

  it('expires as an RFC 3339 UTC time', () => {
    expect(SECURITY_TXT_EXPIRES).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(new Date(SECURITY_TXT_EXPIRES).toISOString()).toBe(SECURITY_TXT_EXPIRES);
  });

  it('is due for renewal from 30 days before Expires', () => {
    const expires = Date.parse(SECURITY_TXT_EXPIRES);
    const day = 24 * 60 * 60 * 1000;
    expect(securityTxtDueForRenewal(new Date(expires - 31 * day))).toBe(false);
    expect(securityTxtDueForRenewal(new Date(expires - 30 * day))).toBe(true);
    expect(securityTxtDueForRenewal(new Date(expires + day))).toBe(true);
  });
});

describe('securityTxtResponse', () => {
  it('answers the text as text/plain', async () => {
    const response = securityTxtResponse();
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(await response.text()).toBe(SECURITY_TXT);
  });
});
