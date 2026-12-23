'use client';
// Cloudflare Turnstile (D-120) for anonymous forms. It shows Cloudflare's widget only, so it has no Figma node (M0.6e).
// The token reaches the form through `onToken` and goes nowhere else: no hidden form field, no storage, no log; the
// API verifies it (M0.4). The page's path must be in its app's `TURNSTILE_PATHS` (`proxy.ts`), or the CSP blocks it.
import { Turnstile as Widget } from '@marsidev/react-turnstile';
import { useId, useMemo } from 'react';

export interface TurnstileProps {
  /** `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, checked at start-up by `turnstileSiteKey()` in the app's env schema (D-226). */
  siteKey: string;
  /** The request's CSP nonce (`nonceOf` in `@veryheard/core/security`); Turnstile passes it on to what it loads. */
  nonce: string;
  /** The token when the check passes; `null` when it expires or fails, so the form only ever holds a current token. */
  onToken: (token: string | null) => void;
}

export function Turnstile({ siteKey, nonce, onToken }: TurnstileProps) {
  // Two widgets on one page would otherwise share the library's default id.
  const id = useId();
  const scriptOptions = useMemo(() => ({ nonce }), [nonce]);
  if (siteKey.trim() === '') throw new Error('Turnstile needs NEXT_PUBLIC_TURNSTILE_SITE_KEY (D-226)');
  if (nonce.trim() === '') throw new Error('Turnstile needs the CSP nonce');
  return (
    <Widget
      id={id}
      siteKey={siteKey}
      scriptOptions={scriptOptions}
      // The design system has no dark theme. No `size`: the library would write it as an inline style, which the CSP
      // refuses; Turnstile's default is 300 × 65 px, inside a 393 px screen.
      options={{ theme: 'light', responseField: false }}
      onSuccess={onToken}
      onExpire={() => {
        onToken(null);
      }}
      onError={() => {
        onToken(null);
      }}
    />
  );
}
