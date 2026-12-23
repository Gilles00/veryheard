// Route guards (D-215, D-221). Every console route but `/sign-in` renders only for a verified session whose platform
// role `getMe` confirms: no verified session → `/sign-in` (no return path until M1); no platform role → Next's 404; a
// `getMe` answer the guard cannot read → throws to Next's error page. Every page, layout, route handler and server
// action in `app/(platform)` awaits `requirePlatformAccess` first (scripts/route-guards.test.mjs).
// Server code only: `@veryheard/core/api/server` fails any client bundle that imports it.
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';

import { canEnterConsole, readAccess, type MeAccess } from '@veryheard/core/access';
import { verifiedApiClient } from '@veryheard/core/api/server';

import { env } from '../env';
import { sessionClient } from './supabase';

/** The caller's access, asked of `getMe` once per request. */
const access = cache(async (): Promise<MeAccess> => {
  const client = await verifiedApiClient(await sessionClient(), { baseUrl: env.parse().server.API_BASE_URL });
  if (!client) redirect('/sign-in');
  return readAccess(client);
});

/** Returns only for a person with a platform role. */
export async function requirePlatformAccess(): Promise<void> {
  if (!canEnterConsole(await access())) notFound();
}
