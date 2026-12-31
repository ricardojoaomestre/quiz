import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@quiz/protocol"],
  reactStrictMode: true,
  allowedDevOrigins: ["127.0.0.1", "localhost"],
};

export default nextConfig;
