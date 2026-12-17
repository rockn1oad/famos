// Serves the bundled service worker (and its source map) at /serwist/*.
// This is how Serwist works with Turbopack. You shouldn't need to edit it.
import { spawnSync } from "node:child_process";
import { createSerwistRoute } from "@serwist/turbopack";

// Use the git commit as the cache version, so each deploy gets a fresh cache.
const revision =
  spawnSync("git", ["rev-parse", "HEAD"], {
    encoding: "utf-8",
  }).stdout?.trim() || crypto.randomUUID();

export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } =
  createSerwistRoute({
    additionalPrecacheEntries: [
      { url: "/~offline", revision },
      { url: "/grocery", revision },
      { url: "/exercise", revision },
    ],
    swSrc: "src/app/sw.ts",
    useNativeEsbuild: true,
  });
