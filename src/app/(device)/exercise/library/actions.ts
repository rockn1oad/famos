"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireParent } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

export type FormState = { message?: string; ok?: boolean };

const FAILED = "Couldn't save that. Try again.";

const number = (label: string, min: number) =>
  z.coerce
    .number(`Enter ${label}.`)
    .min(min, `Check ${label}.`)
    .max(100_000, `Check ${label}.`);

const exerciseSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1, "Enter a name.").max(120),
  icon: z.string().trim().max(16),
  unit_label: z.string().trim().max(60),
  default_minutes: number("the minutes", 0),
  difficulty: z.enum(["easy", "medium", "hard"]),
  track_type: z.enum(["reps", "seconds", "minutes", "distance"]),
  base_target: number("the first goal", 0.01),
  categories: z.array(z.string().max(40)).min(1, "Pick a category."),
  description: z.string().trim().max(2000),
  video_url: z
    .string()
    .trim()
    .max(500)
    .refine((v) => !v || /^https?:\/\//i.test(v), "Use a full web link."),
  active: z.boolean(),
});

/** Add or change an exercise and who it's for. */
export async function saveExercise(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const text = (name: string) => formData.get(name) ?? "";
  const parsed = exerciseSchema.safeParse({
    id: formData.get("id") || undefined,
    name: text("name"),
    icon: text("icon"),
    unit_label: text("unit_label"),
    default_minutes: formData.get("default_minutes") || undefined,
    difficulty: formData.get("difficulty"),
    track_type: formData.get("track_type"),
    base_target: formData.get("base_target") || undefined,
    categories: formData.getAll("categories"),
    description: text("description"),
    video_url: text("video_url"),
    active: formData.get("active") === "on",
  });
  const people = z.array(z.uuid()).safeParse(formData.getAll("assigned"));
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };
  if (!people.success) return { message: FAILED };

  const { id, ...values } = parsed.data;
  const row = {
    ...values,
    icon: values.icon || "💪",
    unit_label: values.unit_label || "each time",
    video_url: values.video_url || null,
  };
  const supabase = await createClient();
  const table = supabase.from("exercises");
  const { data, error } = await (
    id ? table.update(row).eq("id", id) : table.insert(row)
  )
    .select("id")
    .single();
  if (error) {
    console.error("saveExercise failed", error.code, error.message);
    return {
      message: error.code === "23505" ? "That name is already used." : FAILED,
    };
  }

  // Add first, then remove, so a failure never opens it up to everyone.
  if (people.data.length) {
    const added = await supabase.from("exercise_assignments").upsert(
      people.data.map((profile_id) => ({ exercise_id: data.id, profile_id })),
      { onConflict: "exercise_id,profile_id", ignoreDuplicates: true },
    );
    if (added.error) return { message: FAILED };
  }
  let remove = supabase
    .from("exercise_assignments")
    .delete()
    .eq("exercise_id", data.id);
  if (people.data.length) {
    remove = remove.not("profile_id", "in", `(${people.data.join(",")})`);
  }
  if ((await remove).error) return { message: FAILED };

  revalidatePath("/exercise/library");
  return { ok: true, message: "Saved." };
}

/** One person's own minutes and next goal. Empty means the default. */
export async function saveSetting(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const parsed = z
    .object({
      profile_id: z.uuid(),
      exercise_id: z.uuid(),
      minutes: number("the minutes", 0).nullable(),
      target: number("the goal", 0.01).nullable(),
    })
    .safeParse({
      profile_id: formData.get("profile_id"),
      exercise_id: formData.get("exercise_id"),
      minutes: formData.get("minutes") || null,
      target: formData.get("target") || null,
    });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { error } = await supabase
    .from("exercise_settings")
    .upsert(parsed.data, { onConflict: "profile_id,exercise_id" });
  if (error) {
    console.error("saveSetting failed", error.code, error.message);
    return { message: FAILED };
  }
  revalidatePath("/exercise/library");
  return { ok: true, message: "Saved." };
}

export async function redeem(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const parsed = z
    .object({
      person: z.uuid(),
      amount: number("the minutes", 0.01),
      note: z.string().trim().max(200),
    })
    .safeParse({
      person: formData.get("person"),
      amount: formData.get("amount") || undefined,
      note: formData.get("note") ?? "",
    });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { error } = await supabase.rpc("redeem_screen_time", parsed.data);
  if (error) {
    console.error("redeem failed", error.code, error.message);
    return {
      message:
        error.code === "23514" ? "There aren't that many minutes." : FAILED,
    };
  }
  revalidatePath("/exercise/library");
  return { ok: true, message: "Used." };
}
