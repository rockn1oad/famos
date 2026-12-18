"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireParent, requireProfile } from "@/lib/auth/dal";
import { isDate } from "@/lib/dates";
import { LOG_SLOTS, PLAN_SLOTS } from "@/lib/meals/slots";
import { createClient } from "@/lib/supabase/server";

const date = z.string().refine(isDate, "That isn't a date.");

const planSchema = z.object({
  date,
  slot: z.enum(PLAN_SLOTS),
  choice: z.enum(["recipe", "leftovers", "eatout", "clear"]),
  recipeId: z.guid().optional(),
  note: z
    .string()
    .trim()
    .max(500)
    .transform((v) => v || null),
});

/** Set what's planned for one day and slot, or clear it. Parents only. */
export async function setMeal(formData: FormData) {
  await requireParent();
  const input = planSchema.parse({
    date: formData.get("date"),
    slot: formData.get("slot"),
    choice: formData.get("choice"),
    recipeId: formData.get("recipeId") || undefined,
    note: formData.get("note") ?? "",
  });

  const supabase = await createClient();
  if (input.choice === "clear") {
    const { error } = await supabase
      .from("meal_plan")
      .delete()
      .eq("plan_date", input.date)
      .eq("meal_slot", input.slot);
    if (error) throw error;
  } else {
    if (input.choice === "recipe" && !input.recipeId) {
      throw new Error("Pick a recipe.");
    }
    // A slot holds a recipe or a special, never both.
    const { error } = await supabase.from("meal_plan").upsert(
      {
        plan_date: input.date,
        meal_slot: input.slot,
        recipe_id: input.choice === "recipe" ? input.recipeId! : null,
        special: input.choice === "recipe" ? null : input.choice,
        note: input.note,
      },
      { onConflict: "family_id,plan_date,meal_slot" },
    );
    if (error) throw error;
  }

  revalidatePath("/meals");
  redirect(`/meals?week=${input.date}`);
}

export type LogMealState = { message?: string };

const logSchema = z.object({
  slot: z.enum(LOG_SLOTS),
  recipeId: z.guid().optional(),
  label: z.string().trim().max(120),
  calories: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : Number(v)))
    .refine((v) => v === null || (Number.isFinite(v) && v >= 0 && v < 20000), {
      message: "Calories must be a number.",
    }),
});

/** Log a meal for the signed-in person: a recipe, or something of their own. */
export async function logMeal(
  _prev: LogMealState,
  formData: FormData,
): Promise<LogMealState> {
  const me = await requireProfile();
  const parsed = logSchema.safeParse({
    slot: formData.get("slot"),
    recipeId: formData.get("recipeId") || undefined,
    label: formData.get("label") ?? "",
    calories: formData.get("calories") ?? "",
  });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };
  const { slot, recipeId, label, calories } = parsed.data;
  if (!recipeId && !label)
    return { message: "Pick a recipe or type what you ate." };

  const supabase = await createClient();
  let flags = {};
  if (recipeId) {
    const { data: recipe } = await supabase
      .from("recipes")
      .select("has_protein, has_veggie, homemade")
      .eq("id", recipeId)
      .maybeSingle();
    if (!recipe) return { message: "That recipe isn't available." };
    flags = recipe;
  }

  const { error } = await supabase.from("meal_logs").insert({
    profile_id: me.id,
    meal_slot: slot,
    ...(recipeId
      ? { recipe_id: recipeId, ...flags }
      : {
          custom_label: label,
          nutrients: calories === null ? null : { cal: calories },
        }),
  });
  if (error) {
    console.error("logMeal failed", error.code, error.message);
    return { message: "Couldn't save that. Try again." };
  }

  revalidatePath("/meals/log");
  return {};
}

/** Remove one of your own logs (a parent can remove anyone's). */
export async function removeLog(formData: FormData) {
  await requireProfile();
  const id = z.guid().parse(formData.get("id"));
  const supabase = await createClient();
  const { error } = await supabase.from("meal_logs").delete().eq("id", id);
  if (error) throw error;
  revalidatePath("/meals/log");
}
