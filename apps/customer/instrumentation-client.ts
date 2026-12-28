// Browser side of Sentry (D-182, D-236): starts only with a US DSN, with the shared scrubbed options: errors, traces,
// warning and error logs, and a fully masked replay kept only when an error is captured (observability.md §1). Next
// inlines the DSN at build time, so a build without one drops this import and ships no Sentry code to the browser.
import {
  replayUrlScrubber,
  sentryBrowserOptions,
  sentryIngestOrigin,
  sentryReplayOptions,
} from '@veryheard/core/observability';

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
if (dsn && sentryIngestOrigin(dsn)) {
  void import('@sentry/nextjs').then((Sentry) =>
    Sentry.init({
      ...sentryBrowserOptions(dsn),
      integrations: [
        Sentry.replayIntegration(sentryReplayOptions()),
        replayUrlScrubber(),
        Sentry.consoleLoggingIntegration({ levels: ['warn', 'error'] }),
      ],
    }),
  );
}
