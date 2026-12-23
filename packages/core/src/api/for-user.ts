// API calls as the signed-in user (D-111, D-128, D-221). Imported through `./server.ts` only, which keeps it out of
// client bundles; tests import it directly.
import { createApiClient, type ApiClientOptions, type Client } from '@veryheard/api-client';

import type { SessionClient } from '../supabase/index.ts';

type SessionAuth = Pick<SessionClient['auth'], 'getSession' | 'getClaims'>;

/**
 * The session's access token, only once `getClaims` has verified that exact token: its signature against the project's
 * JWKS (or, for a token without an asymmetric key id, by Auth itself) and its expiry. No session, a failed refresh, a
 * forged, expired or malformed token, or Auth out of reach all give `null`. `getSession` alone is never trusted: it
 * only reads the cookie.
 */
export async function verifiedAccessToken(supabase: { auth: SessionAuth }): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return null;
    const { data: verified, error } = await supabase.auth.getClaims(token);
    return !error && typeof verified?.claims.sub === 'string' ? token : null;
  } catch {
    // getClaims throws, rather than returning an error, for some malformed tokens (for example `alg: none`).
    return null;
  }
}

/**
 * A client for `/v1` that sends the verified user's token, or `null` when there is no verified session. The route guards
 * use the difference: `null` sends the person to sign in, a client asks `getMe` (M0.6f).
 */
export async function verifiedApiClient(
  supabase: { auth: SessionAuth },
  options: ApiClientOptions,
): Promise<Client | null> {
  const token = await verifiedAccessToken(supabase);
  if (!token) return null;
  const client = createApiClient(options);
  client.setConfig({ auth: token });
  return client;
}

/** A client for `/v1` that sends the verified user's token, or none: the API then treats the call as anonymous. */
export async function apiClientForUser(supabase: { auth: SessionAuth }, options: ApiClientOptions): Promise<Client> {
  return (await verifiedApiClient(supabase, options)) ?? createApiClient(options);
}
