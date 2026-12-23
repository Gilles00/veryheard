import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { connection } from 'next/server';
import type { ReactNode } from 'react';

import { fontVariables } from '@veryheard/ui/fonts';

import './globals.css';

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
        {/* Passes this app's catalogue to client components (next-intl). */}
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
