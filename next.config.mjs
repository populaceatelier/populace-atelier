/** @type {import('next').NextConfig} */
const nextConfig = {
  // The site doesn't use next/image, so the image optimizer endpoint is switched off entirely
  // (several Next.js security issues were in that endpoint).
  images: { unoptimized: true },
  poweredByHeader: false,
};
export default nextConfig;
