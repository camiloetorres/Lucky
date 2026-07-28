import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // El monorepo vive por encima de apps/web; Next necesita saberlo para el
  // tracing de archivos en el build.
  outputFileTracingRoot: new URL('../..', import.meta.url).pathname,
};

export default nextConfig;
