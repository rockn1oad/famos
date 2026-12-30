"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireParent, requireProfile } from "@/lib/auth/dal";
import { addDays, isDate, today } from "@/lib/dates";
import { getPlan, suggestionData } from "@/lib/meals/queries";
import { LOG_SLOTS, PLAN_SLOTS } from "@/lib/meals/slots";
import {
  cookable,
  feedsFamily,
  pickFromPantry,
  pickHealthy,
} from "@/lib/meals/suggest";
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
export async function saveMeal(formData: FormData) {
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
}

/** The same from the plain page, which then goes back to the plan. */
export async function setMeal(formData: FormData) {
  await saveMeal(formData);
  redirect(`/meals?week=${String(formData.get("date"))}`);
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

export type FillState = { message?: string };

/**
 * Put healthy recipes nobody objects to into the empty slots of the two weeks
 * on screen, from today on. Planned slots are never touched.
 */
export async function fillHealthy(
  _prev: FillState,
  formData: FormData,
): Promise<FillState> {
  await requireParent();
  const input = z
    .object({ start: date, slots: z.enum(["both", ...PLAN_SLOTS]) })
    .parse({ start: formData.get("start"), slots: formData.get("slots") });
  const slots = input.slots === "both" ? PLAN_SLOTS : [input.slots];

  const [{ plan }, { recipes, people }] = await Promise.all([
    getPlan(input.start, 14),
    suggestionData(),
  ]);
  const taken = new Set(plan.map((p) => `${p.plan_date}|${p.meal_slot}`));
  const now = today();
  const empty = Array.from({ length: 14 }, (_, i) => addDays(input.start, i))
    .filter((d) => d >= now)
    .flatMap((d) => slots.map((slot) => ({ date: d, slot })))
    .filter((e) => !taken.has(`${e.date}|${e.slot}`));
  if (!empty.length) return { message: "Nothing to fill: no empty slots." };

  const picks = pickHealthy(
    recipes,
    empty,
    new Set(plan.flatMap((p) => (p.recipe ? [p.recipe.id] : []))),
    people.length,
  );
  if (picks.length) {
    const supabase = await createClient();
    // ignoreDuplicates: a meal someone added meanwhile stays.
    const { error } = await supabase.from("meal_plan").upsert(
      picks.map((p) => ({
        plan_date: p.date,
        meal_slot: p.slot,
        recipe_id: p.recipeId,
      })),
      { onConflict: "family_id,plan_date,meal_slot", ignoreDuplicates: true },
    );
    if (error) throw error;
  }
  revalidatePath("/meals");
  const left = empty.length - picks.length;
  return {
    message: `Filled ${picks.length} of ${empty.length} empty slots.${
      left ? " No more unused healthy recipes for the rest." : ""
    }`,
  };
}

/**
 * Fill the empty dinners of the next 7 days with the recipes the pantry can
 * best make (so what was just bought gets used). Planned dinners stay.
 */
export async function fillFromPantry(
  _prev: FillState,
  formData: FormData,
): Promise<FillState> {
  await requireParent();
  const start = date.parse(formData.get("start"));

  const now = today();
  const from = start > now ? start : now;
  const [{ plan }, { recipes, pantry, people }] = await Promise.all([
    getPlan(from, 7),
    suggestionData(),
  ]);
  const taken = new Set(
    plan.filter((p) => p.meal_slot === "dinner").map((p) => p.plan_date),
  );
  const empty = Array.from({ length: 7 }, (_, i) => addDays(from, i)).filter(
    (d) => !taken.has(d),
  );
  if (!empty.length) return { message: "Nothing to fill: no empty dinners." };

  const dinners = recipes.filter(
    (r) => r.meal_types.includes("dinner") && feedsFamily(r, people.length),
  );
  const picks = pickFromPantry(
    cookable(dinners, pantry),
    empty,
    new Set(plan.flatMap((p) => (p.recipe ? [p.recipe.id] : []))),
  );
  if (picks.length) {
    const supabase = await createClient();
    const { error } = await supabase.from("meal_plan").upsert(
      picks.map((p) => ({
        plan_date: p.date,
        meal_slot: "dinner" as const,
        recipe_id: p.recipeId,
      })),
      { onConflict: "family_id,plan_date,meal_slot", ignoreDuplicates: true },
    );
    if (error) throw error;
  }
  revalidatePath("/meals");
  return {
    message: picks.length
      ? `Planned ${picks.length} of ${empty.length} empty dinners from the pantry.${
          picks.length < empty.length
            ? " No more recipes with most of their ingredients in the house."
            : ""
        }`
      : "No dinner has most of its ingredients in the pantry yet.",
  };
}

/** Plan a recipe in the first free slot of that kind, from today. */
export async function planNext(formData: FormData) {
  await requireParent();
  const input = z
    .object({ recipeId: z.guid(), slot: z.enum(PLAN_SLOTS) })
    .parse({ recipeId: formData.get("recipeId"), slot: formData.get("slot") });
  const now = today();
  const { plan } = await getPlan(now, 28);
  const taken = new Set(
    plan.filter((p) => p.meal_slot === input.slot).map((p) => p.plan_date),
  );
  const free = Array.from({ length: 28 }, (_, i) => addDays(now, i)).find(
    (d) => !taken.has(d),
  );
  if (!free) throw new Error("The next four weeks are full.");
  const supabase = await createClient();
  const { error } = await supabase.from("meal_plan").insert({
    plan_date: free,
    meal_slot: input.slot,
    recipe_id: input.recipeId,
  });
  if (error) throw error;
  revalidatePath("/meals");
  redirect(`/meals?week=${free}`);
}
