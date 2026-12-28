import { describe, expect, it } from 'vitest';

import { sentryBuildOptions } from './build.ts';

describe('sentryBuildOptions', () => {
  it('uploads nothing and creates no release without a token', () => {
    const options = sentryBuildOptions({});
    expect(options.sourcemaps).toEqual({ disable: true, delete: true });
    expect(options.release).toEqual({ create: false, finalize: false });
    expect(options).not.toHaveProperty('authToken');
    expect(options).not.toHaveProperty('org');
  });

  it('uploads from CI with the token, names the release after the deployed commit and deletes the maps', () => {
    const options = sentryBuildOptions({
      CI: 'true',
      SENTRY_AUTH_TOKEN: ['not', 'a', 'token'].join('-'),
      SENTRY_ORG: 'veryheard',
      SENTRY_PROJECT: 'veryheard-customer',
      SENTRY_RELEASE: '0123456789abcdef0123456789abcdef01234567',
    });
    expect(options.sourcemaps).toEqual({ disable: false, delete: true });
    expect(options.release).toEqual({ name: '0123456789abcdef0123456789abcdef01234567', create: true, finalize: true });
    expect(options).toMatchObject({ org: 'veryheard', project: 'veryheard-customer', silent: false });
  });

  it('never sends plugin telemetry and keeps tracing and replay, without iframes, shadow DOM or the worker', () => {
    const options = sentryBuildOptions({});
    expect(options.telemetry).toBe(false);
    expect(options.buildTimeInstrumentation).toBe(false);
    expect(options.bundleSizeOptimizations).toMatchObject({
      excludeReplayIframe: true,
      excludeReplayShadowDom: true,
      excludeReplayWorker: true,
    });
    expect(options.bundleSizeOptimizations).not.toHaveProperty('excludeTracing');
  });
});
