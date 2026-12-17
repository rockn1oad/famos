import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "../supabase/database.types.ts";
import type { Purchase } from "./spend.ts";

const PAGE = 1000; // the API's maximum per request

/** Everything bought since a date, newest first. */
export async function fetchPurchases(
  db: SupabaseClient<Database>,
  since: string,
) {
  const all: Purchase[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("price_entries")
      .select("item_name, store, price, size, noted_on, category_key")
      .eq("price_only", false)
      .gte("noted_on", since)
      .order("noted_on", { ascending: false })
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw error;
    all.push(...data);
    if (data.length < PAGE) return all;
  }
}
