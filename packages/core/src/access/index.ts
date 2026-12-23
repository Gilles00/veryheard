// Who may enter a guarded route, read only from `getMe` (D-215, D-221). Each app's `server/guard.ts` turns these
// answers into Next's redirect, 404 or error page; nothing this module cannot confirm is ever access.
import { getMe, type Client } from '@veryheard/api-client';
import { z } from 'zod';

/**
 * The parts of `Me` the guards read (`docs/contracts/http/components/schemas.yaml`), strictly: required, no coercion,
 * `status` only `active` or `suspended`, no empty slug or role. Other fields are ignored rather than refused, because
 * `/v1` grows additively (AGENTS.md rule 8).
 */
const meAccessSchema = z.object({
  memberships: z.array(z.object({ org_slug: z.string().min(1), status: z.enum(['active', 'suspended']) })),
  platform_roles: z.array(z.string().min(1)),
});

export type MeAccess = z.infer<typeof meAccessSchema>;

/**
 * The caller's access, from `getMe` sent by a client that carries a verified user's token. Only a 200 with the known
 * shape is an answer: any other status, a network error, a body that is not JSON or an unknown shape throws, and the
 * error holds nothing the API sent (D-207). Redirects are never followed and no cache answers.
 */
export async function readAccess(client: Client): Promise<MeAccess> {
  const { data, error, response } = await getMe({ client, redirect: 'error', cache: 'no-store' });
  if (error !== undefined || response?.status !== 200) {
    throw new Error(`getMe did not confirm access (status ${response ? String(response.status) : 'none'})`);
  }
  const parsed = meAccessSchema.safeParse(data);
  if (!parsed.success) throw new Error('getMe answered with a shape the route guards do not know');
  return parsed.data;
}

/**
 * Membership of the organisation the route's slug names, matched exactly, and active. An organisation listed more than
 * once must be active every time.
 */
export function canEnterOrganisation(access: MeAccess, slug: string): boolean {
  const own = access.memberships.filter((m) => m.org_slug === slug);
  return own.length > 0 && own.every((m) => m.status === 'active');
}

/** At least one platform role: every console route but `/sign-in` needs one (D-221). */
export function canEnterConsole(access: MeAccess): boolean {
  return access.platform_roles.length > 0;
}
