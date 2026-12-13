import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // `@veryheard/ui` ships TypeScript source (the font loaders) and CSS, so Next compiles it with the app.
  transpilePackages: ['@veryheard/ui'],
  poweredByHeader: false,
  reactStrictMode: true,
};

export default nextConfig;
