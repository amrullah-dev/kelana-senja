import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Hides the round "N" badge in development. Errors still show up.
  devIndicators: false,
};

export default nextConfig;
