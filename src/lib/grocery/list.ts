/**
 * The shopping list's logic. Pure functions with no imports beyond dates, so
 * they work offline in the browser and can be unit tested. Ported from the old
 * app (server/routes/grocery.js).
 */

export const MEAL_LIST_DAYS = 14;

// Never worth a line on a shopping list.
const NEVER_BUY =
  /^((warm|cold|hot|boiling|lukewarm) )?water$|^(ice|salt|pepper|salt (and|&) pepper|black pepper|kosher salt)$/i;

/**
 * Lower-case words, roughly singular: "tomatoes" -> "tomato", "eggs" -> "egg".
 * (The old app made "tomatoe"; the import converts its saved keys.)
 */
export const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9%\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      if (w.length > 4 && w.endsWith("oes")) return w.slice(0, -2);
      return w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w;
    });

const withoutNotes = (name: string) => name.replace(/\(.*?\)/g, " ");

/** What makes two ingredient names the same line. */
export const itemKey = (name: string) => words(withoutNotes(name)).join(" ");

export type PantryItem = { id: string; name: string; status: string };

/**
 * The pantry item for an ingredient: same words, or one name's words all
 * appear in the other and both end on the same word. Closest length wins.
 */
export function matchPantry(pantry: PantryItem[], name: string) {
  const want = words(withoutNotes(name));
  if (!want.length) return null;
  const last = want[want.length - 1];
  const wanted = new Set(want);
  const hits = pantry
    .map((item) => ({ item, w: words(withoutNotes(item.name)) }))
    .filter(({ w }) => {
      if (w.at(-1) !== last) return false;
      const have = new Set(w);
      return want.every((x) => have.has(x)) || w.every((x) => wanted.has(x));
    })
    .sort(
      (a, b) =>
        Math.abs(a.w.length - want.length) - Math.abs(b.w.length - want.length),
    );
  return hits[0]?.item ?? null;
}

export type PlannedMeal = {
  date: string;
  slot: string;
  recipe: string;
  ingredients: { name: string; quantity: string | null }[];
};

export type MealCheck = {
  item_key: string;
  status: string;
  covered_dates: string[];
  cleared: boolean;
};

export type MealLine = {
  key: string;
  name: string;
  optional: boolean;
  dates: string[];
  uses: { date: string; recipe: string; quantity: string | null }[];
  checked: boolean;
  cleared: boolean;
  skipped: boolean;
  pantry: PantryItem | null;
};

/** One line per ingredient needed by the planned meals. */
export function buildMealList(
  meals: PlannedMeal[],
  checks: MealCheck[],
  pantry: PantryItem[],
): MealLine[] {
  const lines = new Map<
    string,
    { name: string; optional: boolean; uses: MealLine["uses"] }
  >();
  const ordered = [...meals].sort(
    (a, b) => a.date.localeCompare(b.date) || a.slot.localeCompare(b.slot),
  );

  for (const meal of ordered) {
    for (const ingredient of meal.ingredients) {
      const name = ingredient.name.trim();
      const key = itemKey(name);
      if (!key || NEVER_BUY.test(name)) continue;
      const line = lines.get(key) ?? { name, optional: true, uses: [] };
      lines.set(key, line);
      const optional =
        /\(optional\)/i.test(name) ||
        /\boptional\b/i.test(ingredient.quantity ?? "");
      if (!optional) line.optional = false;
      line.uses.push({
        date: meal.date,
        recipe: meal.recipe,
        quantity: ingredient.quantity,
      });
    }
  }

  const checkFor = new Map(checks.map((c) => [c.item_key, c]));
  return [...lines]
    .map(([key, line]) => {
      const dates = [...new Set(line.uses.map((u) => u.date))];
      const check = checkFor.get(key);
      // A tick only counts while it covers every meal that needs the item.
      const covers =
        !!check && dates.every((d) => check.covered_dates.includes(d));
      return {
        key,
        name: line.name.replace(/\s*\(optional\)\s*/i, "").trim(),
        optional: line.optional,
        dates,
        uses: line.uses,
        checked: covers && check.status === "got",
        cleared: covers && check.status === "got" && check.cleared,
        skipped: covers && check.status === "skip",
        pantry: matchPantry(pantry, line.name),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
