import "server-only";

import { addDays } from "@/lib/dates";
import type { PlanSlot } from "@/lib/meals/slots";
import { similarDish } from "@/lib/meals/suggest";
import { photoUrls } from "@/lib/recipes/queries";
import { createClient } from "@/lib/supabase/server";

/**
 * Meal plan and meal log reads. All use the signed-in user's client, so RLS
 * decides what comes back (a kid only ever gets their own logs and goals).
 */

/** `days` days from `start`, with each slot's plan and the theme nights. */
export async function getPlan(start: string, days = 7) {
  const supabase = await createClient();
  const end = addDays(start, days - 1);
  const [plan, themes] = await Promise.all([
    supabase
      .from("meal_plan")
      .select(
        "id, plan_date, meal_slot, special, note, recipe:recipes(id, name, icon, image_path)",
      )
      .gte("plan_date", start)
      .lte("plan_date", end),
    supabase.from("theme_nights").select("day_of_week, icon, label"),
  ]);
  if (plan.error) throw plan.error;
  if (themes.error) throw themes.error;
  const urls = await photoUrls(
    supabase,
    plan.data.map((p) => p.recipe?.image_path ?? null),
  );
  return {
    plan: plan.data.map((p) => ({
      ...p,
      photoUrl: urls.get(p.recipe?.image_path ?? "") ?? null,
    })),
    themes: themes.data,
  };
}

/** One slot's plan, or null if nothing is planned. */
export async function getSlot(date: string, slot: PlanSlot) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("meal_plan")
    .select("id, recipe_id, special, note")
    .eq("plan_date", date)
    .eq("meal_slot", slot)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Everything that can be picked for a meal or a log. */
export async function recipeOptions() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("recipes")
    .select("id, name, icon")
    .is("archived_at", null)
    .order("name");
  if (error) throw error;
  return data;
}

/** One person's logs for a day, with the recipe's numbers where there is one. */
export async function getLogs(profileId: string, date: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("meal_logs")
    .select(
      "id, meal_slot, custom_label, custom_icon, nutrients, addons, created_at, recipe:recipes(id, name, icon, calories_per_serving)",
    )
    .eq("profile_id", profileId)
    .eq("log_date", date)
    .order("created_at");
  if (error) throw error;
  return data;
}

export async function getCalorieGoal(profileId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("nutrition_goals")
    .select("calorie_goal, calorie_mode")
    .eq("profile_id", profileId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Calories in one log: the recipe's, or the custom entry's, plus extras. */
export function logCalories(log: Awaited<ReturnType<typeof getLogs>>[number]) {
  const number = (v: unknown) => (typeof v === "number" ? v : 0);
  const custom =
    log.nutrients && typeof log.nutrients === "object"
      ? number((log.nutrients as Record<string, unknown>).cal)
      : 0;
  const extras = Array.isArray(log.addons)
    ? log.addons.reduce<number>((sum, a) => {
        const per = (a as { per?: Record<string, unknown> } | null)?.per;
        return sum + number(per?.cal);
      }, 0)
    : 0;
  return number(log.recipe?.calories_per_serving) + custom + extras;
}

/** Every active recipe with what's needed to suggest it. */
export async function suggestionData() {
  const supabase = await createClient();
  const [recipes, subs, people, pantry] = await Promise.all([
    supabase
      .from("recipes")
      .select(
        "id, name, icon, image_path, meal_types, servings, has_veggie, has_protein, family_rating, recipe_ingredients(name), recipe_favorites(profile_id)",
      )
      .is("archived_at", null),
    supabase
      .from("recipe_substitutions")
      .select("recipe_id, profile_id, substitute_recipe_id, note"),
    supabase.from("profiles").select("id, display_name"),
    supabase
      .from("pantry_items")
      .select("id, name, status")
      .eq("archived", false)
      .neq("status", "out"),
  ]);
  const error = recipes.error ?? subs.error ?? people.error ?? pantry.error;
  if (error) throw error;
  return {
    recipes: recipes.data!.map((r) => ({
      ...r,
      ingredients: r.recipe_ingredients.map((i) => i.name),
      favorites: r.recipe_favorites.length,
      optOuts: subs.data!.filter((s) => s.recipe_id === r.id).length,
    })),
    pantry: pantry.data!,
    subs: subs.data!,
    people: people.data!,
  };
}

/** Photo links for a few recipes picked from the above. */
export async function recipePhotos(paths: (string | null)[]) {
  return photoUrls(await createClient(), paths);
}

export type Swap = { who: string; dish: string; recipeId: string | null };

/**
 * For each recipe someone swaps out: who, and what they get. The substitute
 * set on the recipe, else its note, else the most similar recipe they do eat
 * (marked "maybe"). RLS means a kid only ever sees their own.
 */
export async function swapsByRecipe() {
  const { recipes, subs, people } = await suggestionData();
  const byId = new Map(recipes.map((r) => [r.id, r]));
  const swaps = new Map<string, Swap[]>();
  for (const sub of subs) {
    const dish = byId.get(sub.recipe_id);
    const who = people.find((p) => p.id === sub.profile_id)?.display_name;
    if (!dish || !who) continue;

    const chosen = byId.get(sub.substitute_recipe_id ?? "");
    const theyDontEat = new Set(
      subs
        .filter((s) => s.profile_id === sub.profile_id)
        .map((s) => s.recipe_id),
    );
    const similar =
      chosen || sub.note ? null : similarDish(dish, recipes, theyDontEat);
    const list = swaps.get(sub.recipe_id) ?? [];
    list.push({
      who,
      dish:
        chosen?.name ??
        sub.note ??
        (similar ? `maybe ${similar.name}` : "something else"),
      recipeId: chosen?.id ?? similar?.id ?? null,
    });
    swaps.set(sub.recipe_id, list);
  }
  return swaps;
}
