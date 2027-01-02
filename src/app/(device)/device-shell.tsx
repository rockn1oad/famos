"use client";

import { AppShell } from "@/components/app-shell";
import { useDeviceMe } from "@/lib/device-me";

export function DeviceShell({ children }: { children: React.ReactNode }) {
  const me = useDeviceMe();
  // Read as the page draws, not on the server: these pages are saved as-is.
  const open =
    typeof document === "undefined" ||
    !document.cookie.includes("sidebar_state=false");

  return (
    // Until the device is read, show the smallest menu.
    <AppShell
      key={me ? "me" : "anyone"}
      name={me?.name ?? ""}
      role={me?.role ?? "kid"}
      defaultOpen={open}
    >
      {children}
    </AppShell>
  );
}
