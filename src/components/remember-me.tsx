"use client";

import { useRememberMe, type Me } from "@/lib/device-me";

export function RememberMe(me: Me) {
  useRememberMe(me);
  return null;
}
