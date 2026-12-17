/**
 * The offline half of the shopping list: what's saved on the device, the
 * changes waiting to be sent, and how a change alters the saved copy. Pure, so
 * it can be unit tested; storage and network live in the page.
 */
import type { PriceEntry, PriceLink } from "../prices/price.ts";
import type { MealCheck, PantryItem, PlannedMeal } from "./list.ts";

export type ListItem = {
  id: string;
  name: string;
  quantity: string | null;
  checked: boolean;
  source: string;
  pantry_item_id: string | null;
};

export type Snapshot = {
  /** When it was fetched (ISO). */
  at: string;
  canEdit: boolean;
  items: ListItem[];
  meals: PlannedMeal[];
  checks: MealCheck[];
  pantry: PantryItem[];
  /** Parents only; missing on lists saved before prices existed. */
  prices?: PriceEntry[];
  links?: PriceLink[];
};

export type Change =
  | {
      type: "add";
      id: string;
      name: string;
      quantity: string | null;
      pantryId: string | null;
    }
  | { type: "tick"; id: string; checked: boolean }
  | { type: "remove"; id: string }
  | {
      type: "meal";
      key: string;
      status: "got" | "skip" | null;
      dates: string[];
      pantryId: string | null;
    }
  | { type: "clear"; itemIds: string[]; mealKeys: string[] };

/** A change waiting to be sent, with an id so it can be removed once it is. */
export type Pending = Change & { opId: string };

/** The saved list as it will look once the change reaches the server. */
export function applyChange(list: Snapshot, change: Change): Snapshot {
  switch (change.type) {
    case "add":
      if (list.items.some((i) => i.id === change.id)) return list;
      return {
        ...list,
        items: [
          ...list.items,
          {
            id: change.id,
            name: change.name,
            quantity: change.quantity,
            checked: false,
            source: "manual",
            pantry_item_id: change.pantryId,
          },
        ],
      };
    case "tick":
      return {
        ...list,
        items: list.items.map((i) =>
          i.id === change.id ? { ...i, checked: change.checked } : i,
        ),
      };
    case "remove":
      return { ...list, items: list.items.filter((i) => i.id !== change.id) };
    case "meal": {
      const others = list.checks.filter((c) => c.item_key !== change.key);
      return {
        ...list,
        checks: change.status
          ? [
              ...others,
              {
                item_key: change.key,
                status: change.status,
                covered_dates: change.dates,
                cleared: false,
              },
            ]
          : others,
      };
    }
    case "clear":
      return {
        ...list,
        items: list.items.filter((i) => !change.itemIds.includes(i.id)),
        checks: list.checks.map((c) =>
          change.mealKeys.includes(c.item_key) ? { ...c, cleared: true } : c,
        ),
      };
  }
}

export const applyAll = (list: Snapshot, pending: Change[]) =>
  pending.reduce(applyChange, list);
