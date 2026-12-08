import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

const nextConfig: NextConfig = {
  compiler: {
    removeConsole: isProd,
  },
  experimental: {
    authInterrupts: true,
  },
};

export default nextConfig;
