// Route guards (D-215, D-221, D-223). A route under `app/o/[slug]` renders only for a verified session whose access
// `getMe` confirms: no verified session, or a two-step check the session still owes → `/sign-in` (no return path until
// M1; M1.4i sends the second case to A53 or A54); access not confirmed → Next's 404, which also hides whether the
// organisation exists; a `getMe` answer the guard cannot read → throws to Next's error page. Every page, layout, route
// handler and server action there awaits `requireOrgAccess` first (scripts/route-guards.test.mjs).
// Server code only: `@veryheard/core/api/server` fails any client bundle that imports it.
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';

import { canEnterOrganisation, passesTwoStep, readAccess, type MeAccess } from '@veryheard/core/access';
import { verifiedApiClient } from '@veryheard/core/api/server';

import { env } from '../env';
import { sessionClient } from './supabase';

/** The caller's access, asked of `getMe` once per request. */
const access = cache(async (): Promise<MeAccess> => {
  const client = await verifiedApiClient(await sessionClient(), { baseUrl: env.parse().server.API_BASE_URL });
  if (!client) redirect('/sign-in');
  return readAccess(client);
});

/** Returns only for an active member of the organisation `slug` names, past any two-step check they must do. */
export async function requireOrgAccess(slug: string): Promise<void> {
  const me = await access();
  if (!passesTwoStep(me, 'organisation')) redirect('/sign-in');
  if (!canEnterOrganisation(me, slug)) notFound();
}
