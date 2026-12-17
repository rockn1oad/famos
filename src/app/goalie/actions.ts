"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireParent } from "@/lib/auth/dal";
import { isDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export type FormState = { message?: string; ok?: boolean };

const FAILED = "Couldn't save that. Try again.";

function done(error: { code?: string; message: string } | null): FormState {
  if (error) {
    console.error("goalie change failed", error.code, error.message);
    return { message: FAILED };
  }
  revalidatePath("/goalie");
  return { ok: true, message: "Saved." };
}

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null);

/** "youtube.com/…" is fine: it gets https:// in front. */
const link = z
  .string()
  .trim()
  .max(500)
  .transform((v) => (v && !/^https?:\/\//i.test(v) ? `https://${v}` : v));

const minutes = z.coerce
  .number("Enter the minutes.")
  .int("Whole minutes.")
  .min(1, "Check the minutes.")
  .max(240, "Check the minutes.");

const id = (formData: FormData) => z.uuid().safeParse(formData.get("id"));

export async function saveDrill(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const parsed = z
    .object({
      name: z.string().trim().min(1, "Enter a name.").max(120),
      focus: optional(40),
      minutes,
      description: optional(2000),
      video_url: link.transform((v) => v || null),
      active: z.boolean(),
    })
    .safeParse({
      name: formData.get("name") ?? "",
      focus: formData.get("focus") ?? "",
      minutes: formData.get("minutes") || undefined,
      description: formData.get("description") ?? "",
      video_url: formData.get("video_url") ?? "",
      active: formData.get("active") === "on",
    });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const drill = id(formData);
  const { error } = await (drill.success
    ? supabase.from("goalie_drills").update(parsed.data).eq("id", drill.data)
    : supabase.from("goalie_drills").insert(parsed.data));
  return done(error);
}

export async function saveResource(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const supabase = await createClient();
  const resource = id(formData);
  if (formData.get("remove")) {
    if (!resource.success) return { message: FAILED };
    const { error } = await supabase
      .from("goalie_resources")
      .delete()
      .eq("id", resource.data);
    return done(error);
  }
  const parsed = z
    .object({
      url: link.pipe(z.string().min(1, "Paste a link.")),
      title: z.string().trim().max(200),
      notes: optional(2000),
    })
    .safeParse({
      url: formData.get("url") ?? "",
      title: formData.get("title") ?? "",
      notes: formData.get("notes") ?? "",
    });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };
  const row = {
    ...parsed.data,
    title: parsed.data.title || parsed.data.url.slice(0, 200),
  };
  const { error } = await (resource.success
    ? supabase.from("goalie_resources").update(row).eq("id", resource.data)
    : supabase.from("goalie_resources").insert(row));
  return done(error);
}

export async function saveSession(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const supabase = await createClient();
  const session = id(formData);
  if (formData.get("remove")) {
    if (!session.success) return { message: FAILED };
    const { error } = await supabase
      .from("goalie_sessions")
      .delete()
      .eq("id", session.data);
    return done(error);
  }
  const parsed = z
    .object({
      profile_id: z.uuid("Pick who it's for."),
      session_date: z.string().refine(isDate, "Pick a date."),
      title: optional(200),
      notes: optional(2000),
      done: z.boolean(),
    })
    .safeParse({
      profile_id: formData.get("profile_id"),
      session_date: formData.get("session_date"),
      title: formData.get("title") ?? "",
      notes: formData.get("notes") ?? "",
      done: formData.get("done") === "on",
    });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };
  const { error } = await (session.success
    ? supabase
        .from("goalie_sessions")
        .update(parsed.data)
        .eq("id", session.data)
    : supabase.from("goalie_sessions").insert(parsed.data));
  return done(error);
}

/** Put a drill in a practice, change it, or take it out. */
export async function saveSessionDrill(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const supabase = await createClient();
  const row = id(formData);
  if (formData.get("remove")) {
    if (!row.success) return { message: FAILED };
    const { error } = await supabase
      .from("goalie_session_drills")
      .delete()
      .eq("id", row.data);
    return done(error);
  }
  const parsed = z
    .object({
      session_id: z.uuid(),
      drill_id: z.uuid("Pick a drill."),
      // Empty means the drill's usual length.
      minutes: minutes.optional(),
      sort_order: z.coerce.number().int("Whole numbers for the order."),
    })
    .safeParse({
      session_id: formData.get("session_id"),
      drill_id: formData.get("drill_id"),
      minutes: formData.get("minutes") || undefined,
      sort_order: formData.get("sort_order") || 0,
    });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };

  let length = parsed.data.minutes;
  if (!length) {
    const drill = await supabase
      .from("goalie_drills")
      .select("minutes")
      .eq("id", parsed.data.drill_id)
      .single();
    if (drill.error) return done(drill.error);
    length = drill.data.minutes;
  }
  const values = { ...parsed.data, minutes: length };
  const { error } = await (row.success
    ? supabase.from("goalie_session_drills").update(values).eq("id", row.data)
    : supabase.from("goalie_session_drills").insert(values));
  return done(error);
}
