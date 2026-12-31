import { execSync } from "node:child_process";
import type { NextConfig } from "next";

// Vercel sets the SHA; elsewhere it comes from the local checkout.
function commitSha(): string {
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 7);
  try {
    return execSync("git rev-parse --short=7 HEAD").toString().trim();
  } catch {
    return "";
  }
}

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_COMMIT_SHA: commitSha() },
  transpilePackages: ["@quiz/protocol"],
  reactStrictMode: true,
  allowedDevOrigins: ["127.0.0.1", "localhost"],
};

export default nextConfig;
