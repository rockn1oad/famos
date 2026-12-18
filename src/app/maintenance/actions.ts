"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireParent } from "@/lib/auth/dal";
import { isDate, today } from "@/lib/dates";
import { doneOn } from "@/lib/home/maintenance";
import { createClient } from "@/lib/supabase/server";

export type FormState = { message?: string; ok?: boolean };

const FAILED = "Couldn't save that. Try again.";

function done(error: { code?: string; message: string } | null): FormState {
  if (error) {
    console.error("maintenance change failed", error.code, error.message);
    return { message: FAILED };
  }
  revalidatePath("/maintenance");
  return { ok: true, message: "Saved." };
}

const blank = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === "" || v == null ? null : v), schema.nullable());

const date = blank(z.string().refine(isDate, "Check the date."));

/** Done on a day (today unless said otherwise): sets when it's next due. */
export async function markDone(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const parsed = z
    .object({
      id: z.uuid(),
      on: date.refine((d) => !d || d <= today(), "That day hasn't happened."),
    })
    .safeParse({ id: formData.get("id"), on: formData.get("on") });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const job = await supabase
    .from("maintenance_jobs")
    .select("frequency_days")
    .eq("id", parsed.data.id)
    .single();
  if (job.error) return done(job.error);
  const { error } = await supabase
    .from("maintenance_jobs")
    .update(doneOn(parsed.data.on ?? today(), job.data.frequency_days))
    .eq("id", parsed.data.id);
  return done(error);
}

export async function saveJob(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const parsed = z
    .object({
      name: z.string().trim().min(1, "Enter a name.").max(200),
      icon: z.string().trim().max(16),
      category: blank(z.string().trim().max(60)),
      frequency_days: blank(
        z.coerce
          .number("Whole days.")
          .int("Whole days.")
          .min(1, "Check the number of days.")
          .max(3650, "Check the number of days."),
      ),
      last_done: date,
      next_due: date,
      notes: blank(z.string().trim().max(10_000)),
      assigned_to: blank(z.uuid()),
      active: z.boolean(),
    })
    .safeParse({
      ...Object.fromEntries(formData),
      icon: formData.get("icon") ?? "",
      active: formData.get("active") === "on",
    });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };

  const row = { ...parsed.data, icon: parsed.data.icon || "🔧" };
  const supabase = await createClient();
  const id = z.uuid().safeParse(formData.get("id"));
  const { error } = await (id.success
    ? supabase.from("maintenance_jobs").update(row).eq("id", id.data)
    : supabase.from("maintenance_jobs").insert(row));
  return done(error);
}
