"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireProfile } from "@/lib/auth/dal";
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
