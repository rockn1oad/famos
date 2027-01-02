/**
 * Name and role of whoever is signed in, kept on the device so the pages that
 * open without signal can draw the navigation. It only decides what the menu
 * shows; the database still decides what anyone can read.
 */
import { useEffect, useSyncExternalStore } from "react";

const KEY = "famos.me";

export type Me = { name: string; role: string };

export const forgetMe = () => localStorage.removeItem(KEY);

const subscribe = (changed: () => void) => {
  window.addEventListener("storage", changed);
  return () => window.removeEventListener("storage", changed);
};

/** Null on the server and until the device has been read. */
export function useDeviceMe(): Me | null {
  const saved = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(KEY),
    () => null,
  );
  try {
    return saved ? (JSON.parse(saved) as Me) : null;
  } catch {
    return null;
  }
}

export function useRememberMe({ name, role }: Me) {
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify({ name, role }));
  }, [name, role]);
}
