import "server-only";

import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

/** Pantry reads, with the signed-in user's client (RLS decides what's visible). */

/** Locations in the family's order, each with how many items need restocking. */
export async function listLocations() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("pantry_locations")
    .select("id, label, icon, sort_order, pantry_items(status)")
    .order("sort_order")
    .order("label");
  if (error) throw error;
  return data.map(({ pantry_items, ...location }) => ({
    ...location,
    total: pantry_items.length,
    low: pantry_items.filter((i) => i.status === "low").length,
    out: pantry_items.filter((i) => i.status === "out").length,
  }));
}

/** One location and its items, or null if it isn't visible. */
export async function getLocation(id: string) {
  if (!z.guid().safeParse(id).success) return null;
  const supabase = await createClient();
  const [location, items] = await Promise.all([
    supabase
      .from("pantry_locations")
      .select("id, label, icon")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("pantry_items")
      .select(
        "id, name, quantity, status, perishable, grocery_items(id, checked)",
      )
      .eq("location_id", id)
      .order("name"),
  ]);
  if (location.error) throw location.error;
  if (items.error) throw items.error;
  if (!location.data) return null;
  return { ...location.data, items: items.data };
}

export async function getItem(id: string) {
  if (!z.guid().safeParse(id).success) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("pantry_items")
    .select("id, name, quantity, status, notes, perishable, location_id")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Everything that's low or out, with where it lives. */
export async function restockList() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("pantry_items")
    .select(
      "id, name, quantity, status, location:pantry_locations(id, label, icon)",
    )
    .neq("status", "ok")
    .order("name");
  if (error) throw error;
  return data;
}

/** Perishables not marked out, longest since last touched first. */
export async function perishables() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("pantry_items")
    .select(
      "id, name, quantity, status, updated_at, location:pantry_locations(id, label, icon)",
    )
    .eq("perishable", true)
    .neq("status", "out")
    .order("updated_at")
    .order("name");
  if (error) throw error;
  return data;
}
