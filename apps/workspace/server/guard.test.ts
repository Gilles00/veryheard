// The workspace guard (D-215, D-221, D-223): no verified session, or a two-step check the session still owes →
// `/sign-in`; access `getMe` does not confirm → Next's 404, which also hides whether the slug exists; an answer the
// guard cannot read → throws to Next's error page. Only an active membership in the slug's organisation passes.
import { createApiClient } from '@veryheard/api-client';
import { verifiedApiClient } from '@veryheard/core/api/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { requireOrgAccess } from './guard';

vi.mock('./supabase', () => ({ sessionClient: () => Promise.resolve({ session: 'this request' }) }));
vi.mock('../env', () => ({ env: { parse: () => ({ server: { API_BASE_URL: 'https://api.test' } }) } }));
// No session, an expired one or a forged token all make this `null`; core proves that against a fake Auth (M0.6d).
vi.mock('@veryheard/core/api/server', () => ({ verifiedApiClient: vi.fn() }));

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const member = (org_slug: string, status: string) => ({
  org_id: '0d7e5b2a-3c1f-4e8b-9a6d-5f2c8b1e7a30',
  org_slug,
  org_name: 'Fernway Market',
  kind: 'company',
  role_key: 'agent',
  permissions: [],
  status,
});
const twoStep = (overrides: object = {}) => ({
  required: true,
  enrolled: true,
  satisfied: true,
  must_set_up_method: false,
  ...overrides,
});
/** `getMe`'s answer; `two_step: null` leaves the field out, as before M1.4. */
const me = (memberships: unknown[], platform_roles: unknown[] = [], two_step: object | null = twoStep()) => ({
  profile: { id: '6f1c2b0e-9d4a-4c7e-8f3b-2a5d7e9c1b40', display_name: 'Sam Rivera', language: 'en', status: 'active' },
  memberships,
  platform_roles,
  app_config: {},
  ...(two_step ? { two_step } : {}),
});

/** A verified session; the API answers `getMe` with `answer`. */
function signedIn(answer: () => Response | Promise<Response>): void {
  const fetch = () => Promise.resolve().then(answer);
  vi.mocked(verifiedApiClient).mockResolvedValue(createApiClient({ baseUrl: 'https://api.test', fetch }));
}

/** What the guard did for `/o/<slug>`: allowed, redirected, Next's 404, or threw anything else. */
async function outcome(slug = 'fernway'): Promise<string> {
  try {
    await requireOrgAccess(slug);
    return 'allowed';
  } catch (error) {
    const digest = (error as { digest?: unknown }).digest;
    if (typeof digest === 'string' && digest.startsWith('NEXT_REDIRECT;')) return digest;
    if (digest === 'NEXT_HTTP_ERROR_FALLBACK;404') return 'not found';
    return 'threw';
  }
}

beforeEach(() => {
  vi.mocked(verifiedApiClient).mockReset();
});

describe('requireOrgAccess', () => {
  it('sends a person without a verified session to sign in, with no return path (until M1)', async () => {
    vi.mocked(verifiedApiClient).mockResolvedValue(null);
    expect(await outcome()).toBe('NEXT_REDIRECT;replace;/sign-in;307;');
  });

  it("verifies this request's session and asks the configured API", async () => {
    signedIn(() => json(200, me([member('fernway', 'active')])));
    await outcome();
    expect(verifiedApiClient).toHaveBeenCalledWith({ session: 'this request' }, { baseUrl: 'https://api.test' });
  });

  it.each([
    ['401', () => json(401, { code: 'AUTH_REQUIRED' })],
    ['404 (no getMe before M1)', () => json(404, { code: 'NOT_FOUND' })],
    ['500', () => json(500, {})],
    ['a network error', () => Promise.reject(new TypeError('fetch failed'))],
    ['an unknown shape', () => json(200, me([member('fernway', 'removed')]))],
  ])('throws to the error page when getMe answers %s', async (_, answer) => {
    signedIn(answer);
    expect(await outcome()).toBe('threw');
  });

  it.each([
    ['a suspended membership', me([member('fernway', 'suspended')])],
    ["a membership in another organisation's slug", me([member('brightfield', 'active')])],
    ['no membership', me([])],
    ['a platform role and no membership', me([], ['support'])],
  ])("gives Next's 404 to %s", async (_, body) => {
    signedIn(() => json(200, body));
    expect(await outcome()).toBe('not found');
  });

  it.each([
    ['no two-step state (before M1.4)', me([member('fernway', 'active')], [], null)],
    ['a required two-step not yet satisfied', me([member('fernway', 'active')], [], twoStep({ satisfied: false }))],
    ['a method still to set up', me([member('fernway', 'active')], [], twoStep({ must_set_up_method: true }))],
    ['an unsatisfied two-step and no membership', me([], [], twoStep({ satisfied: false }))],
  ])('sends a session with %s back to sign in, before any membership is checked', async (_, body) => {
    signedIn(() => json(200, body));
    expect(await outcome()).toBe('NEXT_REDIRECT;replace;/sign-in;307;');
  });

  it("allows an active membership in the slug's organisation", async () => {
    signedIn(() => json(200, me([member('brightfield', 'suspended'), member('fernway', 'active')])));
    expect(await outcome()).toBe('allowed');
  });

  it('allows a session without two-step where none is required', async () => {
    const body = me([member('fernway', 'active')], [], twoStep({ required: false, enrolled: false, satisfied: false }));
    signedIn(() => json(200, body));
    expect(await outcome()).toBe('allowed');
  });
});
