// The API client for server code, acting as the signed-in user once their session is verified, otherwise anonymous
// (D-111, D-221).
import type { Client } from '@veryheard/api-client';
import { apiClientForUser } from '@veryheard/core/api/server';

import { env } from '../env';
import { sessionClient } from './supabase';

export async function apiClient(): Promise<Client> {
  return apiClientForUser(await sessionClient(), { baseUrl: env.parse().server.API_BASE_URL });
}
