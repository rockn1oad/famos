"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireParent } from "@/lib/auth/dal";
import { BLOCKS } from "@/lib/exercise/rules";
import { DAYS } from "@/lib/pocket/rules";
import { createClient } from "@/lib/supabase/server";

export type FormState = { message?: string; ok?: boolean };

const FAILED = "Couldn't save that. Try again.";

function done(error: { code?: string; message: string } | null): FormState {
  if (error) {
    console.error("workout change failed", error.code, error.message);
    return { message: FAILED };
  }
  revalidatePath("/exercise/workouts");
  return { ok: true, message: "Saved." };
}

const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === "" || v == null ? null : v), schema.nullable());

export async function saveWorkout(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const parsed = z
    .object({
      name: z.string().trim().min(1, "Enter a name.").max(120),
      icon: z.string().trim().max(16),
      notes: optional(z.string().trim().max(2000)),
      specialty_label: optional(z.string().trim().max(40)),
      shared: z.boolean(),
      active: z.boolean(),
    })
    .safeParse({
      name: formData.get("name") ?? "",
      icon: formData.get("icon") ?? "",
      notes: formData.get("notes"),
      specialty_label: formData.get("specialty_label"),
      shared: formData.get("shared") === "on",
      active: formData.get("active") === "on",
    });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };

  const row = { ...parsed.data, icon: parsed.data.icon || "💪" };
  const supabase = await createClient();
  const id = z.uuid().safeParse(formData.get("id"));
  const { error } = await (id.success
    ? supabase.from("workouts").update(row).eq("id", id.data)
    : supabase.from("workouts").insert(row));
  return done(error);
}

/** Add an exercise to a workout, change it, or take it out. */
export async function saveStep(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const supabase = await createClient();
  const id = z.uuid().safeParse(formData.get("id"));
  if (formData.get("remove")) {
    if (!id.success) return { message: FAILED };
    const { error } = await supabase
      .from("workout_exercises")
      .delete()
      .eq("id", id.data);
    return done(error);
  }

  const parsed = z
    .object({
      workout_id: z.uuid(),
      exercise_id: z.uuid("Pick an exercise."),
      target: optional(z.coerce.number().min(0.01, "Check the goal.")),
      block: optional(z.enum(Object.keys(BLOCKS) as [string, ...string[]])),
      detail: optional(z.string().trim().max(500)),
      sort_order: z.coerce.number().int("Whole numbers for the order."),
    })
    .safeParse({
      workout_id: formData.get("workout_id"),
      exercise_id: formData.get("exercise_id"),
      target: formData.get("target"),
      block: formData.get("block"),
      detail: formData.get("detail"),
      sort_order: formData.get("sort_order") || 0,
    });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };

  const { error } = await (id.success
    ? supabase.from("workout_exercises").update(parsed.data).eq("id", id.data)
    : supabase.from("workout_exercises").insert(parsed.data));
  return done(error);
}

/** Who does a workout on which days. Replaces what was there. */
export async function savePlan(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const workout = z.uuid().safeParse(formData.get("workout_id"));
  const slots = z
    .array(z.object({ person: z.uuid(), day: z.enum(DAYS) }))
    .safeParse(
      formData.getAll("slot").map((v) => {
        const [person, day] = String(v).split(":");
        return { person, day };
      }),
    );
  if (!workout.success || !slots.success) return { message: FAILED };

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_workout_plan", {
    workout: workout.data,
    slots: slots.data,
  });
  return done(error);
}
