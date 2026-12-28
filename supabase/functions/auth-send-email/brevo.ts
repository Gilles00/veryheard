// Brevo's transactional API (D-183), behind an interface so the tests use a fake. The host is fixed here, redirects are
// refused (the API key must not follow one), and Brevo's answer body is never read: only its status.

import type { OutgoingEmail } from './email.ts';

export type SendResult = { ok: true } | { ok: false; status: number }; // status 0: no answer (network, timeout)

export interface EmailSender {
  send(email: OutgoingEmail): Promise<SendResult>;
}

export const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';
// Supabase gives an HTTP hook 5 s in all (two emails go out at once for an email change), so one call gets 2 s.
const TIMEOUT_MS = 2000;

export function brevoSender(apiKey: string, fetchFn: typeof fetch = fetch): EmailSender {
  return {
    async send(email) {
      let response: Response;
      try {
        response = await fetchFn(BREVO_URL, {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.timeout(TIMEOUT_MS),
          headers: { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({
            sender: { name: 'Veryheard', email: 'no-reply@mail.veryheard.com' },
            replyTo: { email: 'support@veryheard.com' },
            to: [{ email: email.to }],
            subject: email.subject,
            textContent: email.text,
          }),
        });
      } catch {
        return { ok: false, status: 0 };
      }
      await response.body?.cancel().catch(() => {});
      return response.ok ? { ok: true } : { ok: false, status: response.status };
    },
  };
}
