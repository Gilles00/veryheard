// Browser side of Sentry (D-182): starts only with a US DSN, with the same scrubbed options as the server. Errors only:
// no tracing, replay or logs (observability.md §1). Next inlines the DSN at build time, so a build without one drops
// this import and ships no Sentry code to the browser.
import { sentryIngestOrigin, sentryOptions } from '@veryheard/core/observability';

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
if (dsn && sentryIngestOrigin(dsn)) {
  void import('@sentry/nextjs').then((Sentry) => Sentry.init(sentryOptions(dsn)));
}
