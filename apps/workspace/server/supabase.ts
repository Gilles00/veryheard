// The Supabase session of the current request, for server components, route handlers and server actions (D-221).
import { cookies } from 'next/headers';

import { createSessionClient, type SessionClient } from '@veryheard/core/supabase';

import { env } from '../env';

export async function sessionClient(): Promise<SessionClient> {
  const store = await cookies();
  const { public: config } = env.parse();
  return createSessionClient({
    app: 'workspace',
    url: config.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: config.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Server components cannot set cookies; proxy.ts has already refreshed this request's session.
        }
      },
    },
  });
}
