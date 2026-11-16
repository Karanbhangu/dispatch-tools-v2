/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      {
        source: '/imgly-assets/:path*',
        destination: 'https://staticimgly.com/@imgly/background-removal-data/1.4.5/dist/:path*',
      },
    ];
  },
};

module.exports = nextConfig;
