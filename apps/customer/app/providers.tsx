'use client';
// TanStack Query for client components (D-221). Their queries call the API through this app's `/v1` route with
// `browserApiClient()` from `@veryheard/core/api/browser`, so no page script holds a token. Setup from the installed
// version's advanced SSR guide.
import { environmentManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { retryUnlessClientError } from '@veryheard/core/api/browser';

// One client per browser session. On the server a new one per render, so one person's answers never reach another's.
let browserQueryClient: QueryClient | undefined;

function queryClient(): QueryClient {
  if (environmentManager.isServer()) return new QueryClient();
  browserQueryClient ??= new QueryClient({ defaultOptions: { queries: { retry: retryUnlessClientError } } });
  return browserQueryClient;
}

export function Providers({ children }: Readonly<{ children: ReactNode }>): ReactNode {
  return <QueryClientProvider client={queryClient()}>{children}</QueryClientProvider>;
}
