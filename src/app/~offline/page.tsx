import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Offline",
};

// Shown by the service worker when a page isn't cached and there's no signal.
export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-2xl font-semibold">You&apos;re offline</h1>
      <p className="text-muted-foreground">
        This page isn&apos;t saved on this device yet. Check your connection and
        try again.
      </p>
      <a href="/grocery" className="underline">
        Open the grocery list
      </a>
      <a href="/exercise" className="underline">
        Log an exercise
      </a>
    </main>
  );
}
