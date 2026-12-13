import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { fontVariables } from '@veryheard/ui/fonts';

import './globals.css';

export const metadata: Metadata = {
  title: 'Veryheard',
  // No icon exists yet (no brand mark in Figma); an empty one stops browsers asking for `/favicon.ico` and logging a 404.
  icons: { icon: 'data:,' },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className={fontVariables}>
      <body>{children}</body>
    </html>
  );
}
