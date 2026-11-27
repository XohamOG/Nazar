import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Anchor / web3.js are server-only here; keep them out of the edge bundle.
  serverExternalPackages: ["@coral-xyz/anchor"],
};

export default nextConfig;
