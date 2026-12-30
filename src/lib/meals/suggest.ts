/** Choosing recipes: what's healthy, and what the pantry can already make. */
import { itemKey, matchPantry, type PantryItem } from "../grocery/list.ts";

export type Candidate = {
  id: string;
  name: string;
  meal_types: string[];
  has_veggie: boolean;
  has_protein: boolean;
  servings: number;
  family_rating: number | null;
  favorites: number;
  /** How many in the family get something else instead of this. */
  optOuts: number;
};

/** Makes enough for everyone at the table. */
export const feedsFamily = (r: { servings: number }, familySize: number) =>
  r.servings >= familySize;

/** Feeds everyone, has a vegetable and a protein, most of the family eats it, not rated poorly. */
export const isFamilyHealthy = (r: Candidate, familySize: number) =>
  feedsFamily(r, familySize) &&
  r.has_veggie &&
  r.has_protein &&
  r.optOuts * 2 < familySize &&
  (r.family_rating === null || r.family_rating >= 3);

/**
 * One recipe per empty slot, favourites first, never the same one twice (a
 * slot stays empty when they run out). `random` breaks ties, so another
 * fortnight comes out different.
 */
export function pickHealthy<S extends string>(
  recipes: Candidate[],
  empty: { date: string; slot: S }[],
  used: Set<string>,
  familySize: number,
  random: () => number = Math.random,
) {
  const pool = recipes
    .filter((r) => isFamilyHealthy(r, familySize) && !used.has(r.id))
    .map((r) => ({ r, tie: random() }))
    .sort(
      (a, b) =>
        a.r.optOuts - b.r.optOuts ||
        b.r.favorites - a.r.favorites ||
        a.tie - b.tie,
    )
    .map(({ r }) => r);
  return empty.flatMap(({ date, slot }) => {
    const i = pool.findIndex((r) => r.meal_types.includes(slot));
    if (i < 0) return [];
    const [r] = pool.splice(i, 1);
    return [{ date, slot, recipeId: r.id }];
  });
}

// Always in the house, so never counted as missing.
const BASICS = /^(salt|pepper|black pepper|salt (and|&) pepper|water)\b/i;

/**
 * Recipes ranked by how much of them is in the pantry. `inStock` should hold
 * only items that aren't out.
 */
export function cookable<R extends { name: string; ingredients: string[] }>(
  recipes: R[],
  inStock: PantryItem[],
) {
  return recipes
    .flatMap((recipe) => {
      const needed = recipe.ingredients.filter((i) => !BASICS.test(i.trim()));
      if (!needed.length) return [];
      const missing = needed.filter((i) => !matchPantry(inStock, i));
      const have = needed.length - missing.length;
      return have ? [{ recipe, have, total: needed.length, missing }] : [];
    })
    .sort(
      (a, b) =>
        b.have / b.total - a.have / a.total ||
        a.missing.length - b.missing.length ||
        a.recipe.name.localeCompare(b.recipe.name),
    );
}

/**
 * One dinner per empty date from `ranked` (best first, as `cookable` returns
 * it): only recipes with at least `minShare` of their ingredients already in
 * the house, never the same one twice. Dates are left empty when nothing good
 * enough is left.
 */
export function pickFromPantry<
  R extends { recipe: { id: string }; have: number; total: number },
>(ranked: R[], dates: string[], used: Set<string>, minShare = 0.6) {
  const pool = ranked.filter(
    (r) => r.have / r.total >= minShare && !used.has(r.recipe.id),
  );
  return dates.flatMap((date) => {
    const next = pool.shift();
    return next
      ? [{ date, recipeId: next.recipe.id, share: next.have / next.total }]
      : [];
  });
}

type Dish = { id: string; meal_types: string[]; ingredients: string[] };

/**
 * A stand-in for someone who doesn't eat `dish`: the recipe for the same meal
 * that shares the most ingredients, out of the ones they do eat. Null if
 * nothing shares any.
 */
export function similarDish<R extends Dish>(
  dish: Dish,
  others: R[],
  theyDontEat: Set<string>,
) {
  const keys = (d: Dish) =>
    new Set(d.ingredients.filter((i) => !BASICS.test(i.trim())).map(itemKey));
  const mine = keys(dish);
  let best: R | null = null;
  let bestScore = 0;
  for (const other of others) {
    if (other.id === dish.id || theyDontEat.has(other.id)) continue;
    if (!other.meal_types.some((t) => dish.meal_types.includes(t))) continue;
    const theirs = keys(other);
    const shared = [...theirs].filter((k) => mine.has(k)).length;
    const score = shared / (mine.size + theirs.size - shared || 1);
    if (score > bestScore) [best, bestScore] = [other, score];
  }
  return best;
}
