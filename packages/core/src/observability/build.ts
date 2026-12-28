// `withSentryConfig` options for each web app's `next.config.ts` (D-182, observability.md §1). Build time only: a separate
// entry point from the runtime scrubbers, so no browser code imports the module that reads the upload token.

/**
 * Source maps go to Sentry only from CI: `deploy.yml`'s production build sets `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`,
 * `SENTRY_PROJECT` and `SENTRY_RELEASE` (the deployed commit). Without the token (laptops, Vercel previews) nothing is
 * uploaded, no release is created and no source map is published. The client source maps are deleted after the upload,
 * so they are never served.
 */
export function sentryBuildOptions(source: Readonly<Record<string, string | undefined>> = process.env) {
  const upload = Boolean(source['SENTRY_AUTH_TOKEN']);
  // Unset values are left out rather than passed as `undefined` (`exactOptionalPropertyTypes`).
  const set = (key: string, name: string) => (source[name] ? { [key]: source[name] } : {});
  return {
    ...(set('org', 'SENTRY_ORG') as { org?: string }),
    ...(set('project', 'SENTRY_PROJECT') as { project?: string }),
    ...(set('authToken', 'SENTRY_AUTH_TOKEN') as { authToken?: string }),
    // The plugin's own error and timing reports to Sentry stay off.
    telemetry: false,
    silent: !source['CI'],
    release: { ...(set('name', 'SENTRY_RELEASE') as { name?: string }), create: upload, finalize: upload },
    sourcemaps: { disable: !upload, delete: true },
    // Tracing and replay stay in the build (D-236); server dependency instrumentation, the replay of iframes and shadow
    // DOM, and the replay compression worker (it would need a `blob:` worker in the CSP) are left out.
    buildTimeInstrumentation: false,
    bundleSizeOptimizations: {
      excludeDebugStatements: true,
      excludeReplayIframe: true,
      excludeReplayShadowDom: true,
      excludeReplayWorker: true,
    },
    suppressOnRouterTransitionStartWarning: true,
  };
}
