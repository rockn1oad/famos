import "server-only";

import { createClient } from "@supabase/supabase-js";

import type { Database } from "./database.types";

/**
 * Supabase client with the SECRET key. It bypasses Row Level Security, so:
 * - only use it in server actions, after checking who is asking
 *   (e.g. requireParent() from @/lib/auth/dal);
 * - never return its raw results to a kid without filtering.
 * "server-only" makes the build fail if a Client Component imports this.
 */
export function createAdminClient() {
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!secretKey) {
    throw new Error("SUPABASE_SECRET_KEY is not set (see .env.example).");
  }

  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    secretKey,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
