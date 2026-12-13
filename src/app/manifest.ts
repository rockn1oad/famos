import type { MetadataRoute } from "next";

// Served at /manifest.webmanifest. This is what makes the app installable.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FamOS",
    short_name: "FamOS",
    description: "The family hub: meals, fitness, money and home.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F2F2F7",
    theme_color: "#F2F2F7",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
