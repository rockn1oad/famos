"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireParent, requireProfile } from "@/lib/auth/dal";
import { isDate } from "@/lib/dates";
import { DAYS } from "@/lib/pocket/rules";
import { createClient } from "@/lib/supabase/server";

export type FormState = { message?: string; ok?: boolean };

const FAILED = "Couldn't save that. Try again.";

/** Tick, untick, or set the minutes of a practice goal. */
export async function setGoal(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireProfile();
  const parsed = z
    .object({
      goal: z.uuid(),
      day: z.string().refine(isDate),
      done: z.enum(["true", "false"]),
      minutes: z.coerce.number().int().min(0).max(1440).optional(),
    })
    .safeParse({
      goal: formData.get("goal"),
      day: formData.get("day"),
      done: formData.get("done") ?? "false",
      minutes: formData.get("minutes") ?? undefined,
    });
  if (!parsed.success) return { message: FAILED };

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_goal", {
    ...parsed.data,
    done: parsed.data.done === "true",
  });
  if (error) {
    console.error("setGoal failed", error.code, error.message);
    return { message: FAILED };
  }
  revalidatePath("/goals");
  return { ok: true };
}

const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === "" || v == null ? null : v), schema.nullable());

const goalSchema = z.object({
  title: z.string().trim().min(1, "Enter a title.").max(200),
  icon: z.string().trim().max(16),
  kind: z.enum(["chore", "routine", "creative", "errand"]),
  days: z.array(z.enum(DAYS)),
  time_of_day: optional(z.enum(["morning", "afternoon", "evening"])),
  time_label: optional(z.string().trim().max(40)),
  target_minutes: optional(
    z.coerce.number().int("Whole minutes.").min(1).max(1440),
  ),
  pay: optional(z.coerce.number().min(0.01, "Check the pay.").max(10_000)),
  active: z.boolean(),
});

/** Add a goal for one or more people, or change one person's goal. */
export async function saveGoal(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const parsed = goalSchema.safeParse({
    title: formData.get("title") ?? "",
    icon: formData.get("icon") ?? "",
    kind: formData.get("kind"),
    days: formData.getAll("days"),
    time_of_day: formData.get("time_of_day"),
    time_label: formData.get("time_label"),
    target_minutes: formData.get("target_minutes"),
    pay: formData.get("pay"),
    active: formData.get("active") === "on",
  });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };

  const { days, ...values } = parsed.data;
  const row = {
    ...values,
    icon: values.icon || "✅",
    // Every day ticked, or none, both mean every day.
    days: days.length && days.length < DAYS.length ? days : null,
  };
  const supabase = await createClient();
  const id = z.uuid().safeParse(formData.get("id"));
  let error;
  if (id.success) {
    ({ error } = await supabase.from("goals").update(row).eq("id", id.data));
  } else {
    const people = z
      .array(z.uuid())
      .min(1)
      .safeParse(formData.getAll("people"));
    if (!people.success) return { message: "Pick who it's for." };
    const group_id = people.data.length > 1 ? crypto.randomUUID() : null;
    ({ error } = await supabase.from("goals").insert(
      people.data.map((profile_id) => ({
        ...row,
        profile_id,
        group_id,
        // New goals go to the end of the list.
        sort_order: Math.floor(Date.now() / 1000),
      })),
    ));
  }
  if (error) {
    console.error("saveGoal failed", error.code, error.message);
    return { message: FAILED };
  }
  revalidatePath("/goals/manage");
  return { ok: true, message: "Saved." };
}
