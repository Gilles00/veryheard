// next-intl's keys are this app's English catalogue, so a key missing from it fails `pnpm typecheck` (D-031).
import type messages from '@veryheard/core/messages/en/workspace.json';

declare module 'next-intl' {
  interface AppConfig {
    Messages: typeof messages;
  }
}
