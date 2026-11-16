/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      {
        source: '/imgly-assets/:path*',
        // THE FIX: staticimgly.com (No dot between static and imgly!)
        destination: 'https://staticimgly.com/@imgly/background-removal-data/1.7.0/dist/:path*',
      },
    ];
  },
};

module.exports = nextConfig;
