import "server-only";

import { addDays } from "@/lib/dates";
import type { PlanSlot } from "@/lib/meals/slots";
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
        "id, plan_date, meal_slot, special, note, recipe:recipes(id, name, icon)",
      )
      .gte("plan_date", start)
      .lte("plan_date", end),
    supabase.from("theme_nights").select("day_of_week, icon, label"),
  ]);
  if (plan.error) throw plan.error;
  if (themes.error) throw themes.error;
  return { plan: plan.data, themes: themes.data };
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
