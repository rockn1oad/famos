// Server-side reads shared by the import, budget and payday pages.
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

const PAGE = 1000;

/** Every row of a query, past the API's row limit. */
export async function allRows<T>(
  query: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
) {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await query(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...data!);
    if (data!.length < PAGE) return rows;
  }
}

/** The last balance checked on the card, and every line counted since. */
export async function cardState(supabase: Client) {
  const { data, error } = await supabase
    .from("finance_sync_state")
    .select("key, value")
    .in("key", ["card_balance_as_of", "card_balance_at_as_of"]);
  if (error) throw new Error(error.message);
  const state = new Map(data.map((s) => [s.key, s.value]));
  const as_of = state.get("card_balance_as_of");
  if (!as_of) return null;
  const counted = await allRows((from, to) =>
    supabase
      .from("finance_card_moves")
      .select("key:move_key, date:move_date, amount")
      .gt("move_date", as_of)
      .order("move_key")
      .range(from, to),
  );
  return {
    balance: { as_of, base: Number(state.get("card_balance_at_as_of") ?? 0) },
    counted,
  };
}
