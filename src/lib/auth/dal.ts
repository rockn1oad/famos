import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { createClient } from "@/lib/supabase/server";

/**
 * Data Access Layer for "who is signed in". Use these in Server Components
 * and Server Actions; proxy.ts only does a quick redirect, this is the real
 * check. cache() means one lookup per request however often it's called.
 */

export type CurrentProfile = NonNullable<
  Awaited<ReturnType<typeof getCurrentProfile>>
>;

/** The signed-in user's claims (or null), without loading the profile. */
export const getClaims = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims ?? null;
});

/** The signed-in family member, or null if signed out or not in a family. */
export const getCurrentProfile = cache(async () => {
  const claims = await getClaims();
  if (!claims?.sub) return null;

  const supabase = await createClient();
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, family_id, role, display_name, avatar_url, color_theme")
    .eq("id", claims.sub)
    .maybeSingle();

  if (error) throw error;
  if (!profile) return null;

  return { ...profile, email: claims.email ?? null };
});

/** Signed-in family member, or redirect to /login. */
export async function requireProfile() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  return profile;
}

/** Signed-in parent, or redirect (kids go home, signed-out to /login). */
export async function requireParent() {
  const profile = await requireProfile();
  if (profile.role !== "parent") redirect("/");
  return profile;
}
