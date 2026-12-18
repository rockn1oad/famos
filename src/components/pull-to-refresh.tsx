"use client";

import { RefreshCw } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

const TRIGGER = 70; // px of pull that counts as "refresh"
const MAX = 110;

// Pages that keep their own copy of the data offline: a refresh there is a
// full reload.
const RELOAD_PAGES = ["/grocery", "/exercise"];

/**
 * Pull down from the top of the page to refresh, for the installed app
 * (iOS gives home-screen apps no pull-to-refresh of their own). Does nothing
 * in a normal browser tab, which already has one.
 */
export function PullToRefresh() {
  const router = useRouter();
  const pathname = usePathname();
  const [pull, setPull] = useState(0);
  const [pending, startTransition] = useTransition();
  const [standalone, setStandalone] = useState(false);
  const pathRef = useRef(pathname);

  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    const installed =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (!installed) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the display mode
    setStandalone(true);

    let startY: number | null = null;
    let distance = 0;

    const atTop = () => (document.scrollingElement?.scrollTop ?? 0) <= 0;
    // Not while dragging a tile, typing, or inside a drawer.
    const skip = (t: EventTarget | null) =>
      t instanceof Element &&
      !!t.closest(
        '[aria-roledescription="draggable"], input, textarea, select, [role="dialog"]',
      );

    function start(e: TouchEvent) {
      startY =
        e.touches.length === 1 && atTop() && !skip(e.target)
          ? e.touches[0].clientY
          : null;
      distance = 0;
    }
    function move(e: TouchEvent) {
      if (startY === null) return;
      const dy = e.touches[0].clientY - startY;
      if (dy <= 0 || !atTop()) {
        if (distance) setPull(0);
        distance = 0;
        return;
      }
      distance = Math.min(MAX, dy / 2);
      if (e.cancelable) e.preventDefault(); // no rubber-band under our indicator
      setPull(distance);
    }
    function end() {
      if (startY === null) return;
      const done = distance >= TRIGGER;
      startY = null;
      distance = 0;
      setPull(0);
      if (!done) return;
      if (RELOAD_PAGES.some((p) => pathRef.current.startsWith(p))) {
        window.location.reload();
      } else {
        startTransition(() => router.refresh());
      }
    }

    window.addEventListener("touchstart", start, { passive: true });
    window.addEventListener("touchmove", move, { passive: false });
    window.addEventListener("touchend", end);
    window.addEventListener("touchcancel", end);
    return () => {
      window.removeEventListener("touchstart", start);
      window.removeEventListener("touchmove", move);
      window.removeEventListener("touchend", end);
      window.removeEventListener("touchcancel", end);
    };
  }, [router]);

  if (!standalone || (pull === 0 && !pending)) return null;
  const shown = pending ? TRIGGER : pull;
  return (
    <div
      role="status"
      aria-label={pending ? "Refreshing" : "Pull to refresh"}
      className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center"
      style={{ transform: `translateY(${shown - 36 + 8}px)` }}
    >
      <div className="flex size-9 items-center justify-center rounded-full border bg-background shadow-md">
        <RefreshCw
          className={`size-4 text-muted-foreground ${pending ? "animate-spin" : ""}`}
          style={pending ? undefined : { transform: `rotate(${shown * 4}deg)` }}
        />
      </div>
    </div>
  );
}
