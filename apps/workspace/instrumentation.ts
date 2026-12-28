import * as Sentry from '@sentry/nextjs';

import { sentryServerOptions } from '@veryheard/core/observability';

import { env } from './env';

/**
 * Runs once before the server takes requests, in the Node.js and the edge runtime: a missing or invalid variable stops
 * it (names only, no values); with a DSN, Sentry starts with the shared, scrubbed options (D-182, D-236, observability.md §1).
 */
export function register(): void {
  const { public: config } = env.parse();
  if (config.NEXT_PUBLIC_SENTRY_DSN) {
    Sentry.init({
      ...sentryServerOptions(config.NEXT_PUBLIC_SENTRY_DSN),
      integrations: [Sentry.consoleLoggingIntegration({ levels: ['warn', 'error'] })],
    });
  }
}

/** Errors thrown while rendering or in route handlers; a no-op while Sentry is off. */
export const onRequestError = Sentry.captureRequestError;
