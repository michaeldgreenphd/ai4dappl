import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The development indicator sits in the bottom-left corner, on top of the
  // account menu.
  devIndicators: false,
  // `next dev` would otherwise append its own sections to AGENTS.md. That file
  // holds the researchers' ground rules, so this repo keeps it hand-written.
  // AGENTS.md points to the Next.js docs in node_modules instead.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
