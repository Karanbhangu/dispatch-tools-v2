/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      {
        // Whenever the app asks for /imgly-assets/, Vercel secretly fetches it from the CDN
        source: '/imgly-assets/:path*',
        destination: 'https://static.imgly.com/@imgly/background-removal-data/1.7.1/dist/:path*',
      },
    ];
  },
};

module.exports = nextConfig;
