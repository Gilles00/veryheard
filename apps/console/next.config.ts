import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // `@veryheard/core` and `@veryheard/ui` ship TypeScript source (and the theme CSS), so Next compiles them with the app.
  transpilePackages: ['@veryheard/core', '@veryheard/ui'],
  poweredByHeader: false,
  reactStrictMode: true,
};

export default nextConfig;
