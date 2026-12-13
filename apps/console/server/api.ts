// The API client for server code. Importing the generated client here makes `pnpm typecheck` prove it compiles
// under this app's strict settings (M0.5b › Questions).
import { createApiClient, type Client } from '@veryheard/api-client';

import { env } from '../env';

export function apiClient(): Client {
  return createApiClient({ baseUrl: env.parse().server.API_BASE_URL });
}
