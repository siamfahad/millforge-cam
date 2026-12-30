/** @type {import('next').NextConfig} */
const config = {
  output: 'export',
  images: { unoptimized: true },
  reactStrictMode: true,
  trailingSlash: true,
  experimental: { cpus: 2 },
  poweredByHeader: false,
};
export default config;
