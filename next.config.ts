import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    // Needed for optional review photo upload (max 3 MB) plus multipart overhead.
    serverActions: {
      bodySizeLimit: "5mb",
    },
  },
};

export default nextConfig;
