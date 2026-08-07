import type { NextConfig } from 'next';
import path from 'node:path';

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: path.join(process.cwd(), '../..'),
  reactStrictMode: true,
  transpilePackages: ['@price-flyers/contracts'],
  async rewrites() {
    const apiTarget =
      process.env.API_PROXY_TARGET ??
      (process.env.NODE_ENV === 'production'
        ? 'http://api:3001'
        : 'http://localhost:3001');
    return [{ source: '/api/:path*', destination: `${apiTarget}/api/:path*` }];
  },
};

export default nextConfig;
