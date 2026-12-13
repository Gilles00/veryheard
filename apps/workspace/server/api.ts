// The API client for server code. Importing the generated client here makes `pnpm typecheck` prove it compiles
// under this app's strict settings (M0.5b › Questions). The base URL comes from the validated env (M0.6b step 3).
import { createApiClient, type Client } from '@veryheard/api-client';

export function apiClient(baseUrl: string): Client {
  return createApiClient({ baseUrl });
}
