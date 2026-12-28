// RFC 9116 contact file (M0.9c), public on purpose; the text and its renewal live in `@veryheard/core/security`.
import { securityTxtResponse } from '@veryheard/core/security';

export function GET(): Response {
  return securityTxtResponse();
}
