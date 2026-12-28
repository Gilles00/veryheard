import { withSentryConfig } from '@sentry/nextjs/config';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

import { sentryBuildOptions } from '@veryheard/core/observability/build';
import { staticSecurityHeaders } from '@veryheard/core/security';

const nextConfig: NextConfig = {
  // `@veryheard/core` and `@veryheard/ui` ship TypeScript source (and the theme CSS), so Next compiles them with the app.
  transpilePackages: ['@veryheard/core', '@veryheard/ui'],
  poweredByHeader: false,
  // D-129 headers on every response, static files included; the CSP with its nonce comes from `proxy.ts`.
  headers: () => Promise.resolve([{ source: '/:path*', headers: staticSecurityHeaders() }]),
  reactStrictMode: true,
  // Agents take their instructions from the repository's AGENTS.md only (D-217): no generated AGENTS.md per app and
  // no upgrade reminders from the Next CLI. Installed docs stay in node_modules/next/dist/docs (AGENTS.md §7).
  agentRules: false,
  experimental: { agentUpgrade: false },
};

// next-intl finds each request's locale and catalogue in `i18n/request.ts` (D-031).
// Sentry wraps the build last: source maps go up from CI only, then leave the output (D-182).
export default withSentryConfig(createNextIntlPlugin()(nextConfig), sentryBuildOptions());
