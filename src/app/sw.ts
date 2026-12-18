/// <reference lib="webworker" />
// The service worker. Serwist bundles this file and serves it at /serwist/sw.js.
// It precaches the app shell and shows /~offline when a page can't load.
//
//
// Privacy: NOTHING signed-in is ever stored here: no pages, no page data, no
// database responses. Devices are shared and this cache outlives signing out.
// Only the app's own files are kept. The offline features (grocery list and
// exercise logging) keep their data themselves (lib/*/sync.ts) and clear it on
// sign-out.
// Don't bring back Serwist's defaultCache: it stores all of the above.
import type {
  PrecacheEntry,
  RuntimeCaching,
  SerwistGlobalConfig,
} from "serwist";
import { CacheFirst, ExpirationPlugin, NetworkOnly, Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const runtimeCaching: RuntimeCaching[] = [
  {
    // Build files have content hashes in their names and hold no user data.
    // Not on localhost: `next dev` reuses the same file names after every
    // edit, so a saved copy would serve stale code (hydration mismatches).
    matcher: ({ sameOrigin, url }) =>
      sameOrigin &&
      url.hostname !== "localhost" &&
      url.pathname.startsWith("/_next/static/"),
    handler: new CacheFirst({
      cacheName: "app-files",
      plugins: [new ExpirationPlugin({ maxEntries: 128 })],
    }),
  },
  // Everything else comes from the network. (A handler is still needed so the
  // offline page below can stand in when a page can't load.)
  { matcher: /.*/i, handler: new NetworkOnly() },
];

// Caches made by earlier versions, which did hold signed-in pages and data.
const OLD_CACHES = [
  "pages",
  "pages-rsc",
  "pages-rsc-prefetch",
  "others",
  "cross-origin",
  "apis",
  "next-data",
  "static-data-assets",
  "static-image-assets",
  "next-image",
];

self.addEventListener("activate", (event) => {
  event.waitUntil(Promise.all(OLD_CACHES.map((name) => caches.delete(name))));
});

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching,
  fallbacks: {
    entries: [
      {
        url: "/~offline",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

serwist.addEventListeners();
