import type { NextConfig } from "next";
import { withSerwist } from "@serwist/turbopack";

const nextConfig: NextConfig = {
  // Recipe photos are shrunk in the browser first; this is headroom over the
  // 1 MB default.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  // cacheComponents is left off on purpose: Serwist's Turbopack route
  // needs it off, and it keeps auth pages (cookies) simpler to reason about.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// withSerwist lets the /serwist route bundle the service worker with esbuild.
export default withSerwist(nextConfig);
