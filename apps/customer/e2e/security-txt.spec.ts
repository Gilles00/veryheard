// RFC 9116 contact file (M0.9c): served without a session, as plain text, with an `Expires` still ahead.
import { expect, test } from '@playwright/test';

test('/.well-known/security.txt is served as text/plain and not expired @smoke', async ({ request }) => {
  const response = await request.get('/.well-known/security.txt');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toBe('text/plain; charset=utf-8');
  const text = await response.text();
  expect(text).toContain('Contact: mailto:security@veryheard.com\n');
  const expires = /^Expires: (.+)$/m.exec(text)?.[1] ?? '';
  expect(Date.parse(expires)).toBeGreaterThan(Date.now());
});
