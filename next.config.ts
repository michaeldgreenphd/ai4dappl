import type { NextConfig } from "next";

/*
 * DEMO_MODE=true builds the static demo for GitHub Pages (`npm run
 * build:demo`). The demo has no backend: the typed client talks to the mock
 * backend in src/demo, which runs in the browser.
 *
 * The demo build reads only the files that end in .demo.tsx. The server pages
 * (page.tsx, layout.tsx) and the proxy route (api/[...path]/route.ts) are not
 * part of it, so the static export holds no route that needs a server.
 */
const demo = process.env.DEMO_MODE === "true";
const basePath = demo ? (process.env.DEMO_BASE_PATH ?? "/ai4dappl") : "";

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
  env: {
    NEXT_PUBLIC_DEMO_MODE: demo ? "true" : "",
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
  ...(demo
    ? {
        output: "export" as const,
        basePath,
        // An empty base path (a custom domain) needs no prefix.
        assetPrefix: basePath || undefined,
        // GitHub Pages serves /admin/ from admin/index.html.
        trailingSlash: true,
        images: { unoptimized: true },
        pageExtensions: ["demo.tsx"],
      }
    : {}),
};

export default nextConfig;
