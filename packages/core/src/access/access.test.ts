// Guarded routes take access only from `getMe` (D-215, D-221, D-223): anything the guards cannot confirm is refused,
// and an answer they cannot read throws rather than guessing.
import { createApiClient } from '@veryheard/api-client';
import { describe, expect, it } from 'vitest';

import { canEnterConsole, canEnterOrganisation, passesTwoStep, readAccess, type MeAccess } from './index.ts';

type Body = Record<string, unknown>;

const membership = (overrides: Body = {}): Body => ({
  org_id: '0d7e5b2a-3c1f-4e8b-9a6d-5f2c8b1e7a30',
  org_slug: 'fernway',
  org_name: 'Fernway Market',
  kind: 'company',
  role_key: 'agent',
  permissions: ['cases.view'],
  status: 'active',
  ...overrides,
});

const me = (overrides: Body = {}): Body => ({
  profile: { id: '6f1c2b0e-9d4a-4c7e-8f3b-2a5d7e9c1b40', display_name: 'Sam Rivera', language: 'en', status: 'active' },
  memberships: [membership()],
  platform_roles: [],
  app_config: {},
  ...overrides,
});

const cleared = { required: true, enrolled: true, satisfied: true, must_set_up_method: false };

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** `readAccess` against a fake API that answers every request with `answer`; also returns the requests it saw. */
async function read(answer: () => Response | Promise<Response>): Promise<{ access: MeAccess; requests: Request[] }> {
  const requests: Request[] = [];
  const client = createApiClient({
    baseUrl: 'https://api.test',
    fetch: async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
      requests.push(new Request(input, init));
      return answer();
    },
  });
  return { access: await readAccess(client), requests };
}

describe('readAccess', () => {
  it('reads the fields the guards use from a 200 answer, and nothing else', async () => {
    const { access, requests } = await read(() => json(200, me({ platform_roles: ['support'] })));
    expect(access).toEqual({ memberships: [{ org_slug: 'fernway', status: 'active' }], platform_roles: ['support'] });
    expect(requests.map((r) => [r.method, new URL(r.url).pathname])).toEqual([['GET', '/v1/me']]);
  });

  it('reads the two-step fields the guards use, when getMe sends them', async () => {
    const twoStep = { ...cleared, required_by: [{ reason: 'role' }], method_last_used: 'totp' };
    const { access } = await read(() => json(200, me({ two_step: twoStep })));
    expect(access.two_step).toEqual({ required: true, satisfied: true, must_set_up_method: false });
  });

  it('never follows a redirect or uses a cached answer', async () => {
    const { requests } = await read(() => json(200, me()));
    expect(requests[0]?.redirect).toBe('error');
    expect(requests[0]?.cache).toBe('no-store');
  });

  it('ignores fields it does not read, because /v1 grows additively', async () => {
    const body = me({ memberships: [membership({ seat: 'full' })], notifications: { email: true }, later: 1 });
    await expect(read(() => json(200, body))).resolves.toBeDefined();
  });

  it('throws on any answer but 200', async () => {
    for (const status of [201, 204, 301, 302, 400, 401, 403, 404, 429, 500, 503]) {
      const answer = () => (status === 204 ? new Response(null, { status }) : json(status, me()));
      await expect(read(answer), `status ${String(status)}`).rejects.toThrow();
    }
  });

  it('throws when the API cannot be reached', async () => {
    await expect(read(() => Promise.reject(new TypeError('fetch failed')))).rejects.toThrow();
  });

  it('throws on a 200 body that is not JSON', async () => {
    const html = () => new Response('<html>', { status: 200, headers: { 'content-type': 'application/json' } });
    await expect(read(html)).rejects.toThrow();
  });

  it('throws on a shape it does not know', async () => {
    const unknown: unknown[] = [
      null,
      [],
      'me',
      me({ memberships: undefined }),
      me({ platform_roles: undefined }),
      me({ memberships: {} }),
      me({ memberships: [null] }),
      me({ memberships: [membership({ org_slug: undefined })] }),
      me({ memberships: [membership({ org_slug: 7 })] }),
      me({ memberships: [membership({ org_slug: '' })] }),
      me({ memberships: [membership({ status: undefined })] }),
      me({ memberships: [membership({ status: 'removed' })] }),
      me({ memberships: [membership({ status: 'ACTIVE' })] }),
      me({ platform_roles: 'support' }),
      me({ platform_roles: [1] }),
      me({ platform_roles: [''] }),
      me({ two_step: null }),
      me({ two_step: true }),
      me({ two_step: {} }),
      me({ two_step: { ...cleared, satisfied: 'yes' } }),
      me({ two_step: { required: true, satisfied: true } }),
    ];
    for (const body of unknown) {
      await expect(
        read(() => json(200, body)),
        JSON.stringify(body),
      ).rejects.toThrow();
    }
  });

  it('keeps what the API sent out of the error', async () => {
    const body = me({ memberships: [membership({ status: 'removed', org_name: 'maya.chen@example.com' })] });
    const error = await read(() => json(200, body)).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).not.toMatch(/maya|example\.com|removed|Fernway/);
  });
});

const access = (overrides: Partial<MeAccess> = {}): MeAccess => ({
  memberships: [{ org_slug: 'fernway', status: 'active' }],
  platform_roles: [],
  ...overrides,
});

describe('canEnterOrganisation', () => {
  it('allows an active membership in the organisation the slug names', () => {
    expect(canEnterOrganisation(access(), 'fernway')).toBe(true);
  });

  it('refuses a suspended membership', () => {
    expect(
      canEnterOrganisation(access({ memberships: [{ org_slug: 'fernway', status: 'suspended' }] }), 'fernway'),
    ).toBe(false);
  });

  it("refuses another organisation's slug, a slug that differs only in case, and no membership", () => {
    expect(canEnterOrganisation(access(), 'brightfield')).toBe(false);
    expect(canEnterOrganisation(access(), 'Fernway')).toBe(false);
    expect(canEnterOrganisation(access({ memberships: [] }), 'fernway')).toBe(false);
  });

  it('does not let an active membership elsewhere open a suspended one', () => {
    const memberships: MeAccess['memberships'] = [
      { org_slug: 'brightfield', status: 'active' },
      { org_slug: 'fernway', status: 'suspended' },
    ];
    expect(canEnterOrganisation(access({ memberships }), 'fernway')).toBe(false);
  });

  it('refuses an organisation listed as both active and suspended', () => {
    const memberships: MeAccess['memberships'] = [
      { org_slug: 'fernway', status: 'active' },
      { org_slug: 'fernway', status: 'suspended' },
    ];
    expect(canEnterOrganisation(access({ memberships }), 'fernway')).toBe(false);
  });

  it('is not opened by a platform role (platform staff see no tenant content, D-029)', () => {
    expect(canEnterOrganisation(access({ memberships: [], platform_roles: ['support'] }), 'fernway')).toBe(false);
  });
});

describe('canEnterConsole', () => {
  it('allows a person with a platform role', () => {
    expect(canEnterConsole(access({ platform_roles: ['support'] }))).toBe(true);
  });

  it('refuses a person without one, whatever their memberships', () => {
    expect(canEnterConsole(access())).toBe(false);
    expect(canEnterConsole(access({ memberships: [] }))).toBe(false);
  });
});

describe('passesTwoStep', () => {
  const withTwoStep = (two_step: Partial<NonNullable<MeAccess['two_step']>>): MeAccess =>
    access({ two_step: { required: false, satisfied: false, must_set_up_method: false, ...two_step } });

  it('in an organisation, needs a satisfied two-step only where getMe says it is required (D-164)', () => {
    expect(passesTwoStep(withTwoStep({}), 'organisation')).toBe(true);
    expect(passesTwoStep(withTwoStep({ required: true, satisfied: true }), 'organisation')).toBe(true);
    expect(passesTwoStep(withTwoStep({ required: true }), 'organisation')).toBe(false);
  });

  it('in the console, always needs a satisfied two-step: every platform staff member must use it (D-027)', () => {
    expect(passesTwoStep(withTwoStep({ satisfied: true }), 'console')).toBe(true);
    expect(passesTwoStep(withTwoStep({ required: true, satisfied: true }), 'console')).toBe(true);
    expect(passesTwoStep(withTwoStep({}), 'console')).toBe(false);
    expect(passesTwoStep(withTwoStep({ required: true }), 'console')).toBe(false);
  });

  it('refuses while a method must be set up, even in a satisfied session', () => {
    for (const scope of ['organisation', 'console'] as const) {
      expect(passesTwoStep(withTwoStep({ must_set_up_method: true }), scope)).toBe(false);
      expect(passesTwoStep(withTwoStep({ required: true, satisfied: true, must_set_up_method: true }), scope)).toBe(
        false,
      );
    }
  });

  it('refuses when getMe sends no two-step state (before M1.4 adds it)', () => {
    expect(passesTwoStep(access(), 'organisation')).toBe(false);
    expect(passesTwoStep(access(), 'console')).toBe(false);
  });
});
