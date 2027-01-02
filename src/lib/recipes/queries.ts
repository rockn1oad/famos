import "server-only";

import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

/**
 * Recipe reads. All use the signed-in user's client, so RLS decides what comes
 * back: a kid only ever gets their own favourites and substitutions.
 */

export const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"] as const;
export type MealType = (typeof MEAL_TYPES)[number];

const PHOTO_URL_SECONDS = 60 * 60;

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Temporary links to photos in the private bucket, keyed by object path. */
export async function photoUrls(supabase: Supabase, paths: (string | null)[]) {
  const wanted = paths.filter((p): p is string => Boolean(p));
  if (!wanted.length) return new Map<string, string>();

  const { data, error } = await supabase.storage
    .from("recipe-images")
    .createSignedUrls(wanted, PHOTO_URL_SECONDS);
  if (error) {
    console.error("photoUrls failed", error.message);
    return new Map<string, string>(); // show recipes without photos
  }
  return new Map(
    data.flatMap((d) =>
      d.path && d.signedUrl ? [[d.path, d.signedUrl] as const] : [],
    ),
  );
}

export async function listRecipes(filters: {
  meal?: MealType;
  q?: string;
  archived?: boolean;
}) {
  const supabase = await createClient();
  let query = supabase
    .from("recipes")
    .select(
      "id, name, icon, meal_types, calories_per_serving, image_path, recipe_favorites(profile_id)",
    )
    .order("name");

  query = filters.archived
    ? query.not("archived_at", "is", null)
    : query.is("archived_at", null);

  if (filters.meal) query = query.contains("meal_types", [filters.meal]);
  if (filters.q) {
    // Escape LIKE wildcards so they're searched for literally.
    query = query.ilike("name", `%${filters.q.replace(/[\\%_]/g, "\\$&")}%`);
  }

  const { data, error } = await query;
  if (error) throw error;

  const urls = await photoUrls(
    supabase,
    data.map((r) => r.image_path),
  );
  return data.map((r) => ({
    ...r,
    photoUrl: r.image_path ? (urls.get(r.image_path) ?? null) : null,
  }));
}

/** One recipe with everything on its page, or null if it isn't visible. */
export async function getRecipe(id: string) {
  if (!z.guid().safeParse(id).success) return null;

  const supabase = await createClient();
  const [recipe, ingredients, addons, favorites, substitutions, people] =
    await Promise.all([
      supabase.from("recipes").select("*").eq("id", id).maybeSingle(),
      supabase
        .from("recipe_ingredients")
        .select("id, name, quantity, section, sort_order")
        .eq("recipe_id", id)
        .order("sort_order"),
      supabase
        .from("recipe_addons")
        .select("id, name, choice_group, calories_per_serving")
        .eq("recipe_id", id)
        .order("sort_order"),
      supabase
        .from("recipe_favorites")
        .select("profile_id")
        .eq("recipe_id", id),
      supabase
        .from("recipe_substitutions")
        .select("id, profile_id, substitute_recipe_id, note")
        .eq("recipe_id", id),
      supabase.from("profiles").select("id, display_name"),
    ]);

  const failed = [
    recipe,
    ingredients,
    addons,
    favorites,
    substitutions,
    people,
  ].find((r) => r.error);
  if (failed?.error) throw failed.error;
  if (!recipe.data) return null;

  const names = new Map(people.data!.map((p) => [p.id, p.display_name]));
  const substituteIds = substitutions.data!.flatMap((s) =>
    s.substitute_recipe_id ? [s.substitute_recipe_id] : [],
  );
  const substituteRecipes = substituteIds.length
    ? await supabase.from("recipes").select("id, name").in("id", substituteIds)
    : null;
  const substituteNames = new Map(
    substituteRecipes?.data?.map((r) => [r.id, r.name]),
  );

  const urls = await photoUrls(supabase, [recipe.data.image_path]);

  return {
    ...recipe.data,
    photoUrl: recipe.data.image_path
      ? (urls.get(recipe.data.image_path) ?? null)
      : null,
    ingredients: ingredients.data!,
    addons: addons.data!,
    favoritedBy: favorites.data!.map((f) => ({
      profileId: f.profile_id,
      name: names.get(f.profile_id) ?? "Someone",
    })),
    substitutions: substitutions.data!.map((s) => ({
      id: s.id,
      name: names.get(s.profile_id) ?? "Someone",
      note: s.note,
      substitute: s.substitute_recipe_id
        ? {
            id: s.substitute_recipe_id,
            name:
              substituteNames.get(s.substitute_recipe_id) ?? "Another recipe",
          }
        : null,
    })),
  };
}
