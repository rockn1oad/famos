import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "../supabase/database.types.ts";
import type { PriceEntry } from "./price.ts";

const PAGE = 1000; // the API's maximum per request

/** Every price the signed-in person may see (none, for a kid). */
export async function fetchPrices(db: SupabaseClient<Database>) {
  const all: PriceEntry[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("price_entries")
      .select(
        "id, item_name, store, price, size, on_sale, price_only, noted_on, created_at",
      )
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw error;
    all.push(...data);
    if (data.length < PAGE) return all;
  }
}
