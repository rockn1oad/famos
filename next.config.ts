import type { NextConfig } from "next";
import { withSerwist } from "@serwist/turbopack";

const nextConfig: NextConfig = {
  // Room for receipt PDFs (up to 4 MB) and shrunken recipe photos; the
  // default is 1 MB.
  experimental: { serverActions: { bodySizeLimit: "4.5mb" } },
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
