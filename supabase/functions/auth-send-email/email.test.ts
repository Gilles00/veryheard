import assert from 'node:assert/strict';
import { codeEmails, codeText } from './email.ts';

const USER = { id: 'u1', email: 'stanley@example.com', new_email: 'stan@example.org' };

function payload(action: string, data: Record<string, unknown> = {}, user: Record<string, unknown> = USER) {
  return { user, email_data: { email_action_type: action, token: '123456', token_hash: 'h1', ...data } };
}

Deno.test('the code email is the D-232 text: code out of the subject, no link, no HTML', () => {
  const result = codeEmails(payload('magiclink'));
  assert.deepEqual(result, {
    action: 'magiclink',
    emails: [{ to: 'stanley@example.com', subject: 'Your Veryheard code', text: codeText('123456') }],
  });
  assert.equal(
    codeText('123456'),
    'Your code is 123456.\n\nEnter it in Veryheard to continue.\n\n' +
      "If you didn't ask for this code, you can ignore this email; someone may have typed your address by mistake.\n\n" +
      'Veryheard\n',
  );
  assert.ok(!/https?:|<|www\./.test(codeText('123456')));
});

Deno.test('signup, email, magiclink and reauthentication send the code to the user', () => {
  for (const action of ['signup', 'email', 'magiclink', 'reauthentication']) {
    const result = codeEmails(payload(action));
    assert.equal(result?.action, action);
    assert.deepEqual(result?.emails.map((e) => e.to), ['stanley@example.com']);
  }
});

Deno.test('email_change: each address gets its own code when both are present, else the new address only', () => {
  const secure = codeEmails(payload('email_change', { token_new: '654321', token_hash_new: 'h2' }));
  assert.deepEqual(secure?.emails.map((e) => [e.to, e.text.split('\n')[0]]), [
    ['stanley@example.com', 'Your code is 123456.'],
    ['stan@example.org', 'Your code is 654321.'],
  ]);
  const single = codeEmails(payload('email_change'));
  assert.deepEqual(single?.emails.map((e) => [e.to, e.text.split('\n')[0]]), [
    ['stan@example.org', 'Your code is 123456.'],
  ]);
});

Deno.test('every other action type, and anything not the hook shape, is refused', () => {
  for (const action of ['recovery', 'invite', 'password_changed_notification', 'identity_linked_notification', '']) {
    assert.equal(codeEmails(payload(action)), null, action);
  }
  for (const bad of [null, [], 'x', {}, { user: USER }, { email_data: {} }, { user: [], email_data: {} }]) {
    assert.equal(codeEmails(bad), null);
  }
});

Deno.test('a missing or odd address or code is refused', () => {
  assert.equal(codeEmails(payload('magiclink', { token: '12345' })), null);
  assert.equal(codeEmails(payload('magiclink', { token: '12345a' })), null);
  assert.equal(codeEmails(payload('magiclink', { token: undefined })), null);
  assert.equal(codeEmails(payload('magiclink', {}, { email: 'not an address' })), null);
  assert.equal(codeEmails(payload('magiclink', {}, { email: 'a@b\r\nBcc: x@y' })), null);
  assert.equal(codeEmails(payload('magiclink', {}, {})), null);
  assert.equal(codeEmails(payload('email_change', { token_new: '654321' }, { email: 'a@b.c' })), null);
});
