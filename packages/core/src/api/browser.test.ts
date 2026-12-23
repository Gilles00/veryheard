// Browser code calls the API only through the app's own `/v1` route (D-221): its client has a relative base URL, and
// TanStack Query does not repeat a call the API refused.
import { describe, expect, it } from 'vitest';

import { browserApiClient, retryUnlessClientError } from './browser.ts';

describe('browserApiClient', () => {
  it("builds paths on the page's own origin, never the API's", () => {
    const client = browserApiClient();
    expect(client.getConfig().baseUrl).toBe('');
    expect(client.buildUrl({ url: '/v1/orgs/{org_id}/members', path: { org_id: 'o-1' }, query: { limit: 5 } })).toBe(
      '/v1/orgs/o-1/members?limit=5',
    );
  });

  it('is one client for the whole browser session', () => {
    expect(browserApiClient()).toBe(browserApiClient());
  });
});

describe('retryUnlessClientError', () => {
  const problem = (status: number) => ({ type: 'https://api.test/problems/x', title: 'x', status, code: 'X' });

  it.each([400, 401, 403, 404, 405, 409, 410, 422, 429])('never retries a %i answer', (status) => {
    expect(retryUnlessClientError(0, problem(status))).toBe(false);
  });

  it('retries a 5xx answer or a network failure up to three times', () => {
    for (const error of [problem(500), problem(502), problem(503), new TypeError('Failed to fetch'), 'Bad gateway']) {
      expect([0, 1, 2, 3].map((failures) => retryUnlessClientError(failures, error))).toEqual([
        true,
        true,
        true,
        false,
      ]);
    }
  });
});
