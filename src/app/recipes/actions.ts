"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireParent, requireProfile } from "@/lib/auth/dal";
import {
  addonsSchema,
  ingredientsSchema,
  recipeSchema,
} from "@/lib/recipes/input";
import { createClient } from "@/lib/supabase/server";

const inputSchema = z.object({
  recipeId: z.guid(),
  favorite: z.enum(["true", "false"]),
});

/** Add or remove the signed-in person's own favourite. */
export async function setFavorite(formData: FormData) {
  const me = await requireProfile();
  const { recipeId, favorite } = inputSchema.parse({
    recipeId: formData.get("recipeId"),
    favorite: formData.get("favorite"),
  });

  const supabase = await createClient();
  const { error } =
    favorite === "true"
      ? await supabase
          .from("recipe_favorites")
          .upsert(
            { recipe_id: recipeId, profile_id: me.id },
            { onConflict: "recipe_id,profile_id", ignoreDuplicates: true },
          )
      : await supabase
          .from("recipe_favorites")
          .delete()
          .eq("recipe_id", recipeId)
          .eq("profile_id", me.id);
  if (error) throw error;

  revalidatePath("/recipes");
  revalidatePath(`/recipes/${recipeId}`);
}

export type SaveRecipeState = { message?: string };

const PHOTO_BUCKET = "recipe-images";
// The form shrinks photos before sending, so real ones are far below this.
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

function jsonList(value: FormDataEntryValue | null): unknown {
  try {
    return JSON.parse(String(value));
  } catch {
    return null; // fails validation below
  }
}

/** Create a recipe (no id field) or update one. Parents only. */
export async function saveRecipe(
  _prev: SaveRecipeState,
  formData: FormData,
): Promise<SaveRecipeState> {
  const parent = await requireParent();

  const id = z.guid().safeParse(formData.get("id")).data;
  const text = (name: string) => String(formData.get(name) ?? "");
  const recipe = recipeSchema.safeParse({
    name: text("name"),
    icon: text("icon"),
    servings: text("servings"),
    prep_time_minutes: text("prep_time_minutes"),
    meal_types: formData.getAll("meal_types"),
    tags: text("tags"),
    instructions: text("instructions"),
    source_url: text("source_url"),
    calories_per_serving: text("calories_per_serving"),
    protein_g: text("protein_g"),
    carbs_g: text("carbs_g"),
    fat_g: text("fat_g"),
  });
  const ingredients = ingredientsSchema.safeParse(
    jsonList(formData.get("ingredients")),
  );
  const addons = addonsSchema.safeParse(jsonList(formData.get("addons")));
  const invalid = recipe.error ?? ingredients.error ?? addons.error;
  if (invalid) return { message: invalid.issues[0]?.message };

  const upload = formData.get("photo");
  const photo = upload instanceof File && upload.size > 0 ? upload : null;
  if (photo && (photo.type !== "image/jpeg" || photo.size > MAX_PHOTO_BYTES)) {
    return { message: "That photo couldn't be used. Try another one." };
  }

  const supabase = await createClient();
  const { data: savedId, error } = await supabase.rpc("save_recipe", {
    p_recipe: recipe.data!,
    p_ingredients: ingredients.data!,
    p_addons: addons.data!,
    p_id: id,
  });
  if (error) {
    console.error("saveRecipe failed", error.code, error.message);
    return { message: "Couldn't save the recipe. Try again." };
  }

  // The recipe is saved from here on, so a photo problem must not leave the
  // person on the form: submitting a new recipe again would duplicate it.
  let photoFailed = false;
  if (photo || formData.get("remove_photo") === "on") {
    photoFailed = !(await replacePhoto(
      supabase,
      parent.family_id,
      savedId,
      photo,
    ));
  }

  revalidatePath("/recipes");
  revalidatePath(`/recipes/${savedId}`);
  redirect(`/recipes/${savedId}${photoFailed ? "?photo=failed" : ""}`);
}

/** Point the recipe at a new photo (or none), then delete the old file. */
async function replacePhoto(
  supabase: Awaited<ReturnType<typeof createClient>>,
  familyId: string,
  recipeId: string,
  photo: File | null,
) {
  const { data: before, error: readError } = await supabase
    .from("recipes")
    .select("image_path")
    .eq("id", recipeId)
    .single();
  if (readError) return false;

  // A new name each time, so no cache can show the previous photo.
  const path = photo ? `${familyId}/${recipeId}-${Date.now()}.jpg` : null;
  if (photo && path) {
    const { error } = await supabase.storage
      .from(PHOTO_BUCKET)
      .upload(path, photo, { contentType: "image/jpeg" });
    if (error) {
      console.error("photo upload failed", error.message);
      return false;
    }
  }

  const { error } = await supabase
    .from("recipes")
    .update({ image_path: path, edited_at: new Date().toISOString() })
    .eq("id", recipeId);
  if (error) return false;

  if (before.image_path) {
    const removed = await supabase.storage
      .from(PHOTO_BUCKET)
      .remove([before.image_path]);
    if (removed.error) {
      console.error("old photo not removed", removed.error.message);
    }
  }
  return true;
}

/** Hide a recipe from the list, or bring it back. Parents only. */
export async function setArchived(formData: FormData) {
  await requireParent();
  const { recipeId, archived } = z
    .object({ recipeId: z.guid(), archived: z.enum(["true", "false"]) })
    .parse({
      recipeId: formData.get("recipeId"),
      archived: formData.get("archived"),
    });

  const supabase = await createClient();
  const now = new Date().toISOString();
  const { error } = await supabase
    .from("recipes")
    .update({ archived_at: archived === "true" ? now : null, edited_at: now })
    .eq("id", recipeId);
  if (error) throw error;

  revalidatePath("/recipes");
  revalidatePath(`/recipes/${recipeId}`);
}
