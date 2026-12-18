import "server-only";

import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

/** Pantry reads, with the signed-in user's client (RLS decides what's visible). */

/** Locations in the family's order, each with how many items need restocking. */
export async function listLocations() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("pantry_locations")
    .select("id, label, icon, sort_order, pantry_items(status, archived)")
    .order("sort_order")
    .order("label");
  if (error) throw error;
  return data.map(({ pantry_items: all, ...location }) => {
    const pantry_items = all.filter((i) => !i.archived);
    return {
      ...location,
      total: pantry_items.length,
      low: pantry_items.filter((i) => i.status === "low").length,
      out: pantry_items.filter((i) => i.status === "out").length,
    };
  });
}

/** Every location with its items, for the pantry page (switching is instant). */
export async function pantryBrowse() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("pantry_locations")
    .select(
      "id, label, icon, sort_order, pantry_items(id, name, quantity, status, staple, archived, perishable, price_name, photo_path, grocery_items(id, checked))",
    )
    .order("sort_order")
    .order("label");
  if (error) throw error;

  // Temporary links to the photos in the private bucket.
  const paths = data.flatMap((l) =>
    l.pantry_items.flatMap((i) => (i.photo_path ? [i.photo_path] : [])),
  );
  const urls = new Map<string, string>();
  if (paths.length) {
    const signed = await supabase.storage
      .from("pantry-images")
      .createSignedUrls(paths, 60 * 60);
    if (signed.error) {
      console.error("pantry photo links failed", signed.error.message);
    } else {
      for (const d of signed.data) {
        if (d.path && d.signedUrl) urls.set(d.path, d.signedUrl);
      }
    }
  }

  return data.map(({ pantry_items, ...location }) => ({
    ...location,
    items: pantry_items
      .map(({ photo_path, ...item }) => ({
        ...item,
        photoUrl: photo_path ? (urls.get(photo_path) ?? null) : null,
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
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
      .eq("archived", false)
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
    .select(
      "id, name, quantity, status, notes, perishable, staple, price_name, location_id",
    )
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
    .eq("archived", false)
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
    .eq("archived", false)
    .order("updated_at")
    .order("name");
  if (error) throw error;
  return data;
}

/** The latest price seen for each price book name, newest first. Parents only. */
export async function latestPrices() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("price_entries")
    .select("item_name, store, price, noted_on")
    .order("noted_on", { ascending: false })
    .limit(2000);
  if (error) throw error;
  const latest: Record<string, { store: string; price: number; on: string }> =
    {};
  for (const e of data) {
    if (!(e.item_name in latest)) {
      latest[e.item_name] = {
        store: e.store,
        price: Number(e.price),
        on: e.noted_on,
      };
    }
  }
  return latest;
}
