/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Rakip analizi/keşif (Meta + AI) 30 sn'yi aşabiliyor; varsayılan proxy 30 sn'de kesiyordu
  experimental: { proxyTimeout: 180_000 },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**.cdninstagram.com' },
      { protocol: 'https', hostname: '**.fbcdn.net' },
    ],
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${process.env.API_URL ?? 'http://localhost:4100'}/api/:path*`,
      },
    ];
  },
};
export default nextConfig;
