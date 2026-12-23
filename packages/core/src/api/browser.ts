// `@veryheard/core/api/browser`: the API client for browser code (D-221). It calls the app's own `/v1` route, which
// verifies the session and calls the API on the server, so no page script ever holds a token.
import { createApiClient, type Client } from '@veryheard/api-client';

let client: Client | undefined;

/** The browser's client for `/v1`, one per page session, on a relative base URL: the app's same-origin route. */
export function browserApiClient(): Client {
  client ??= createApiClient({ baseUrl: '' });
  return client;
}

/**
 * TanStack Query's `retry` in the browser: up to three retries for a failure that may pass (a 5xx answer, the network),
 * none for a 4xx answer, which asking again will not change. API errors are problem+json bodies carrying `status`.
 */
export function retryUnlessClientError(failureCount: number, error: unknown): boolean {
  const status = typeof error === 'object' && error !== null && 'status' in error ? error.status : undefined;
  const clientError = typeof status === 'number' && status >= 400 && status < 500;
  return failureCount < 3 && !clientError;
}
