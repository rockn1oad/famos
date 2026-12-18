/**
 * Device storage and the server side of the shopping list. Browser only.
 * localStorage is plenty here: two weeks of meals and a short list.
 */
import { addDays, today } from "@/lib/dates";
import { fetchPrices } from "@/lib/prices/fetch";
import { createClient } from "@/lib/supabase/client";

import { MEAL_LIST_DAYS } from "./list";
import type { Change, Pending, Snapshot } from "./offline";

const LIST_KEY = "famos.grocery.list";
const QUEUE_KEY = "famos.grocery.queue";

type Saved = { userId: string; list: Snapshot };

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}

export const savedList = () => read<Saved>(LIST_KEY);

export const saveList = (userId: string, list: Snapshot) =>
  localStorage.setItem(LIST_KEY, JSON.stringify({ userId, list }));

/** Forget the saved list (someone signed out or another person signed in). */
export const clearList = () => localStorage.removeItem(LIST_KEY);

/** Changes not yet sent. Kept per person, so nobody sends another's. */
export const queue = (userId: string): Pending[] =>
  read<Record<string, Pending[]>>(QUEUE_KEY)?.[userId] ?? [];

function setQueue(userId: string, pending: Pending[]) {
  const all = read<Record<string, Pending[]>>(QUEUE_KEY) ?? {};
  all[userId] = pending;
  localStorage.setItem(QUEUE_KEY, JSON.stringify(all));
}

export function enqueue(userId: string, change: Change) {
  setQueue(userId, [
    ...queue(userId),
    { ...change, opId: crypto.randomUUID() },
  ]);
}

/** Send one change. Every one is safe to send twice. */
async function send(change: Change) {
  const db = createClient();
  switch (change.type) {
    case "add":
      return db.from("grocery_items").upsert(
        {
          id: change.id,
          name: change.name,
          quantity: change.quantity,
          pantry_item_id: change.pantryId,
        },
        { onConflict: "id", ignoreDuplicates: true },
      );
    case "tick":
      return db
        .from("grocery_items")
        .update({ checked: change.checked })
        .eq("id", change.id);
    case "remove":
      return db.from("grocery_items").delete().eq("id", change.id);
    case "meal":
      if (!change.status) {
        return db
          .from("grocery_meal_checks")
          .delete()
          .eq("item_key", change.key);
      }
      return db.from("grocery_meal_checks").upsert(
        {
          item_key: change.key,
          status: change.status,
          covered_dates: change.dates,
          cleared: false,
          pantry_item_id: change.pantryId,
        },
        { onConflict: "family_id,item_key" },
      );
    case "clear": {
      if (change.mealKeys.length) {
        const result = await db
          .from("grocery_meal_checks")
          .update({ cleared: true })
          .in("item_key", change.mealKeys);
        if (result.error) return result;
      }
      return db.from("grocery_items").delete().in("id", change.itemIds);
    }
  }
}

/**
 * Send waiting changes in order. Stops at a network or sign-in problem and
 * keeps the rest; drops a change the database refuses, or it would block the
 * queue for good. Returns how many were refused.
 */
export async function sendQueue(userId: string) {
  let refused = 0;
  for (;;) {
    const [next] = queue(userId);
    if (!next) return refused;
    const { error, status } = await send(next);
    if (error) {
      const permanent =
        status >= 400 && status < 500 && ![401, 408, 429].includes(status);
      if (!permanent) throw error;
      console.error("grocery change refused", next.type, error.code);
      refused++;
    }
    setQueue(
      userId,
      queue(userId).filter((p) => p.opId !== next.opId),
    );
  }
}

/** A fresh copy of everything the list is built from. */
export async function fetchList(userId: string): Promise<Snapshot> {
  const db = createClient();
  const start = today();
  const [me, items, plan, checks, pantry, prices, links] = await Promise.all([
    db.from("profiles").select("role").eq("id", userId).single(),
    db
      .from("grocery_items")
      .select("id, name, quantity, checked, source, pantry_item_id")
      .order("created_at"),
    db
      .from("meal_plan")
      .select(
        "plan_date, meal_slot, recipe:recipes(name, recipe_ingredients(name, quantity, sort_order))",
      )
      .gte("plan_date", start)
      .lte("plan_date", addDays(start, MEAL_LIST_DAYS - 1))
      .not("recipe_id", "is", null),
    db
      .from("grocery_meal_checks")
      .select("item_key, status, covered_dates, cleared"),
    db.from("pantry_items").select("id, name, status").eq("archived", false),
    fetchPrices(db),
    db.from("price_links").select("name, price_name"),
  ]);
  const error =
    me.error ??
    items.error ??
    plan.error ??
    checks.error ??
    pantry.error ??
    links.error;
  if (error) throw error;

  return {
    at: new Date().toISOString(),
    canEdit: me.data!.role === "parent",
    items: items.data!,
    meals: plan.data!.flatMap((p) =>
      p.recipe
        ? [
            {
              date: p.plan_date,
              slot: p.meal_slot,
              recipe: p.recipe.name,
              ingredients: [...p.recipe.recipe_ingredients].sort(
                (a, b) => a.sort_order - b.sort_order,
              ),
            },
          ]
        : [],
    ),
    checks: checks.data!,
    pantry: pantry.data!,
    prices,
    links: links.data!,
  };
}
