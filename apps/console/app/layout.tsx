import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { connection } from 'next/server';
import type { ReactNode } from 'react';

import { fontVariables } from '@veryheard/ui/fonts';

import './globals.css';
import { Providers } from './providers';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Metadata');
  return {
    title: t('title'),
    // No icon exists yet (no brand mark in Figma); an empty one stops browsers asking for `/favicon.ico` and logging a
    // 404.
    icons: { icon: 'data:,' },
  };
}

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>): Promise<ReactNode> {
  // Every page renders per request, so each one carries that request's CSP nonce (proxy.ts, D-129).
  await connection();
  return (
    <html lang={await getLocale()} className={fontVariables}>
      <body>
        {/* This app's catalogue (next-intl), then TanStack Query, for client components. */}
        <NextIntlClientProvider>
          <Providers>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
