import type { Metadata } from 'next';
import { connection } from 'next/server';
import type { ReactNode } from 'react';

import { fontVariables } from '@veryheard/ui/fonts';

import './globals.css';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: 'Veryheard',
  // No icon exists yet (no brand mark in Figma); an empty one stops browsers asking for `/favicon.ico` and logging a 404.
  icons: { icon: 'data:,' },
};

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>): Promise<ReactNode> {
  // Every page renders per request, so each one carries that request's CSP nonce (proxy.ts, D-129).
  await connection();
  return (
    <html lang="en" className={fontVariables}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
