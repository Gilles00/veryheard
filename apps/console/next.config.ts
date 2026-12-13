import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // `@veryheard/core` and `@veryheard/ui` ship TypeScript source (and the theme CSS), so Next compiles them with the app.
  transpilePackages: ['@veryheard/core', '@veryheard/ui'],
  poweredByHeader: false,
  reactStrictMode: true,
  // Agents take their instructions from the repository's AGENTS.md only (D-217): no generated AGENTS.md per app and
  // no upgrade reminders from the Next CLI. Installed docs stay in node_modules/next/dist/docs (AGENTS.md §7).
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
