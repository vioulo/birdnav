import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@prisma/client", "prisma"],
  // Next 16 blocks cross-origin dev assets (HMR client, RSC payloads) by default.
  // Opening the dev server through the machine's LAN address leaves the page
  // unhydrated, so category chips and other client interactions do nothing.
  allowedDevOrigins: ["192.168.*.*"],
};

export default nextConfig;
