// Route guards (D-215, D-221, D-223). Every console route but `/sign-in` renders only for a verified session whose
// platform role and satisfied two-step check `getMe` confirms: no verified session, or a two-step check the session
// still owes → `/sign-in` (no return path until M1; M1.4i sends the second case to A53 or A54); no platform role →
// Next's 404; a `getMe` answer the guard cannot read → throws to Next's error page. Every page, layout, route handler
// and server action in `app/(platform)` awaits `requirePlatformAccess` first (scripts/route-guards.test.mjs).
// Server code only: `@veryheard/core/api/server` fails any client bundle that imports it.
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';

import { canEnterConsole, passesTwoStep, readAccess, type MeAccess } from '@veryheard/core/access';
import { verifiedApiClient } from '@veryheard/core/api/server';

import { env } from '../env';
import { sessionClient } from './supabase';

/** The caller's access, asked of `getMe` once per request. */
const access = cache(async (): Promise<MeAccess> => {
  const client = await verifiedApiClient(await sessionClient(), { baseUrl: env.parse().server.API_BASE_URL });
  if (!client) redirect('/sign-in');
  return readAccess(client);
});

/** Returns only for a person with a platform role whose session passed the two-step check. */
export async function requirePlatformAccess(): Promise<void> {
  const me = await access();
  if (!passesTwoStep(me, 'console')) redirect('/sign-in');
  if (!canEnterConsole(me)) notFound();
}
