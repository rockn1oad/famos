// Putting a receipt's items into the pantry. No database in here, so it runs
// in the browser (the review screen) and in tests.
import { itemKey } from "../grocery/list.ts";

export type Place = "fridge" | "pantry" | "household";

const FRIDGE_WORDS = [
  "milk",
  "egg",
  "cheese",
  "yogurt",
  "butter",
  "cream",
  "chicken",
  "beef",
  "pork",
  "bacon",
  "sausage",
  "salmon",
  "fish",
  "turkey",
  "tofu",
  "hummus",
  "lettuce",
  "spinach",
  "cucumber",
  "tomato",
  "pepper",
  "berr",
  "grape",
  "avocado",
  "kombucha",
  "juice",
];
const HOUSEHOLD_WORDS = [
  "paper towel",
  "toilet",
  "tissue",
  "detergent",
  "cleaning",
  "garbage",
  "propane",
  "soap",
  "battery",
  "foil",
  "wrap",
  "bag",
];
// Goes off within about a week: shows up on the use-it-up list.
const PERISHABLE_WORDS = [
  "milk",
  "egg",
  "chicken",
  "beef",
  "pork",
  "bacon",
  "sausage",
  "salmon",
  "fish",
  "turkey",
  "lettuce",
  "spinach",
  "cucumber",
  "tomato",
  "berr",
  "grape",
  "avocado",
  "banana",
  "mango",
  "cherr",
  "yogurt",
  "cream",
  "hummus",
  "tofu",
];

const has = (name: string, words: string[]) => {
  const lower = name.toLowerCase();
  return words.some((w) => lower.includes(w));
};

/** Where a receipt line most likely lives, and whether it spoils quickly. */
export function placement(name: string) {
  const place: Place = has(name, HOUSEHOLD_WORDS)
    ? "household"
    : has(name, FRIDGE_WORDS)
      ? "fridge"
      : "pantry";
  return { place, perishable: has(name, PERISHABLE_WORDS) };
}

export type Location = { id: string; label: string };

/** The family's own location for a place, or the first one if none fits. */
export function locationFor(locations: Location[], place: Place) {
  const find = (pattern: RegExp) =>
    locations.find((l) => pattern.test(l.label));
  const match =
    place === "fridge"
      ? (find(/^fridge$/i) ?? find(/fridge/i))
      : place === "household"
        ? find(/clean|house/i)
        : (find(/kitchen pantry/i) ?? find(/pantry/i));
  return (match ?? locations[0])?.id ?? null;
}

export type Incoming = {
  name: string;
  quantity: string | null;
  locationId: string;
  perishable: boolean;
};
export type Existing = { id: string; name: string };

/**
 * New pantry rows for what isn't there yet, and the ids of what is (to be put
 * back in stock). A name that appears twice on a receipt counts once.
 */
export function mergePantry(existing: Existing[], incoming: Incoming[]) {
  const byKey = new Map(existing.map((e) => [itemKey(e.name), e.id]));
  const seen = new Set<string>();
  const add: Incoming[] = [];
  const restock: { id: string; quantity: string | null }[] = [];
  for (const item of incoming) {
    const key = itemKey(item.name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const id = byKey.get(key);
    if (id) restock.push({ id, quantity: item.quantity });
    else add.push(item);
  }
  return { add, restock };
}
