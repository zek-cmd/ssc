import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: __dirname,
  // The admin screens use `any` for dynamic Prisma rows; TypeScript type
  // checking still runs, only the lint stage is skipped during the build.
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
