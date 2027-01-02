"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireParent } from "@/lib/auth/dal";
import { parseDiagram } from "@/lib/coach/diagram";
import { moveId } from "@/lib/coach/plan";
import { teamBySlug } from "@/lib/coach/teams";
import { isDate } from "@/lib/dates";
import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

export type FormState = { message?: string; ok?: boolean };

const FAILED = "Couldn't save that. Try again.";

function done(error: { code?: string; message: string } | null): FormState {
  if (error) {
    console.error("goalie change failed", error.code, error.message);
    return { message: FAILED };
  }
  revalidatePath("/goalie", "layout");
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

const VIDEO_BUCKET = "drill-videos";
const VIDEO_TYPES: Record<string, string> = {
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
};
/** <family id>/<random id>.<ext>: what createVideoUpload makes. */
const VIDEO_PATH = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(mp4|mov|webm)$/;

/**
 * A one-time ticket for the browser to upload a video straight to storage
 * (it is too big to pass through the app). The server picks the file's name
 * and folder, so it can only land in this family's folder.
 */
export async function createVideoUpload(
  contentType: string,
): Promise<{ path: string; token: string } | { message: string }> {
  const me = await requireParent();
  const ext = VIDEO_TYPES[contentType];
  if (!ext) return { message: "Use an MP4, MOV or WebM video." };
  const path = `${me.family_id}/${crypto.randomUUID()}.${ext}`;
  const supabase = await createClient();
  const { data, error } = await supabase.storage
    .from(VIDEO_BUCKET)
    .createSignedUploadUrl(path);
  if (error) {
    console.error("video upload ticket failed", error.message);
    return { message: "Couldn't start the upload. Try again." };
  }
  return { path, token: data.token };
}

/** Throw away a video that was uploaded but never saved with a drill. */
export async function discardVideo(path: string): Promise<void> {
  const me = await requireParent();
  if (!VIDEO_PATH.test(path) || !path.startsWith(`${me.family_id}/`)) return;
  const supabase = await createClient();
  await supabase.storage.from(VIDEO_BUCKET).remove([path]);
}

export async function saveDrill(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const me = await requireParent();
  const parsed = z
    .object({
      name: z.string().trim().min(1, "Enter a name.").max(120),
      focus: optional(40),
      minutes,
      description: optional(2000),
      video_url: link.transform((v) => v || null),
      active: z.boolean(),
      goalie_only: z.boolean(),
    })
    .safeParse({
      name: formData.get("name") ?? "",
      focus: formData.get("focus") ?? "",
      minutes: formData.get("minutes") || undefined,
      description: formData.get("description") ?? "",
      video_url: formData.get("video_url") ?? "",
      active: formData.get("active") === "on",
      goalie_only: formData.get("goalie_only") === "on",
    });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };

  // Only a video this family uploaded (createVideoUpload) can be attached.
  const videoPath = String(formData.get("video_path") ?? "") || null;
  if (
    videoPath &&
    (!VIDEO_PATH.test(videoPath) || !videoPath.startsWith(`${me.family_id}/`))
  ) {
    return { message: "That video couldn't be used. Upload it again." };
  }

  // Re-checked here, so only a well-formed diagram is ever stored.
  const values = {
    ...parsed.data,
    diagram: parseDiagram(formData.get("diagram")) as Json | null,
    video_path: videoPath,
  };

  const supabase = await createClient();
  const drill = id(formData);
  if (!drill.success) {
    const { error } = await supabase.from("goalie_drills").insert(values);
    return done(error);
  }
  const before = await supabase
    .from("goalie_drills")
    .select("video_path")
    .eq("id", drill.data)
    .single();
  const { error } = await supabase
    .from("goalie_drills")
    .update(values)
    .eq("id", drill.data);
  // A replaced or removed video is deleted, so old files don't pile up.
  const old = before.data?.video_path;
  if (!error && old && old !== videoPath) {
    await supabase.storage.from(VIDEO_BUCKET).remove([old]);
  }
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
      // A kid, or a team ("team:u11-thompson").
      who: z
        .string()
        .refine(
          (v) =>
            v.startsWith("team:")
              ? teamBySlug(v.slice(5)) !== undefined
              : z.uuid().safeParse(v).success,
          "Pick who it's for.",
        ),
      session_date: z.string().refine(isDate, "Pick a date."),
      // "18:30", or empty when the time isn't set.
      start_time: z
        .string()
        .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Check the start time.")
        .or(z.literal(""))
        .transform((v) => v || null),
      title: optional(200),
      notes: optional(2000),
      done: z.boolean(),
    })
    .safeParse({
      who: formData.get("who"),
      session_date: formData.get("session_date"),
      start_time: formData.get("start_time") ?? "",
      title: formData.get("title") ?? "",
      notes: formData.get("notes") ?? "",
      done: formData.get("done") === "on",
    });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };
  const { who, ...rest } = parsed.data;
  const values = {
    ...rest,
    profile_id: who.startsWith("team:") ? null : who,
    team: who.startsWith("team:") ? who.slice(5) : null,
  };
  if (session.success) {
    const { error } = await supabase
      .from("goalie_sessions")
      .update(values)
      .eq("id", session.data);
    return done(error);
  }
  const made = await supabase
    .from("goalie_sessions")
    .insert(values)
    .select("id")
    .single();
  if (made.error) return done(made.error);
  // A new practice opens straight in the builder, to add drills.
  revalidatePath("/goalie", "layout");
  redirect(`/goalie/${made.data.id}`);
}

const rowId = z.uuid();

/** Add a drill to the end of a practice, for its usual length. */
export async function addBlock(
  sessionId: string,
  drillId: string,
): Promise<FormState> {
  await requireParent();
  const ids = z.tuple([z.uuid(), z.uuid()]).safeParse([sessionId, drillId]);
  if (!ids.success) return { message: FAILED };
  const supabase = await createClient();
  const [drill, last] = await Promise.all([
    supabase.from("goalie_drills").select("minutes").eq("id", drillId).single(),
    supabase
      .from("goalie_session_drills")
      .select("sort_order")
      .eq("session_id", sessionId)
      .order("sort_order", { ascending: false })
      .limit(1),
  ]);
  if (drill.error) return done(drill.error);
  if (last.error) return done(last.error);
  const { error } = await supabase.from("goalie_session_drills").insert({
    session_id: sessionId,
    drill_id: drillId,
    minutes: drill.data.minutes,
    sort_order: (last.data[0]?.sort_order ?? 0) + 1,
  });
  return done(error);
}

/** Change a block's minutes, or what the goalies do in it (null = same as team). */
export async function updateBlock(
  id: string,
  patch: { minutes?: number; goalie_drill_id?: string | null },
): Promise<FormState> {
  await requireParent();
  const row = rowId.safeParse(id);
  const values = z
    .object({
      minutes: minutes.optional(),
      goalie_drill_id: z.uuid().nullable().optional(),
    })
    .safeParse(patch);
  if (!row.success || !values.success) return { message: FAILED };
  const supabase = await createClient();
  const { error } = await supabase
    .from("goalie_session_drills")
    .update(values.data)
    .eq("id", row.data);
  return done(error);
}

/** Move a block one place earlier (-1) or later (1). */
export async function moveBlock(
  id: string,
  direction: -1 | 1,
): Promise<FormState> {
  await requireParent();
  const row = rowId.safeParse(id);
  if (!row.success) return { message: FAILED };
  const supabase = await createClient();
  const one = await supabase
    .from("goalie_session_drills")
    .select("session_id")
    .eq("id", row.data)
    .single();
  if (one.error) return done(one.error);
  const all = await supabase
    .from("goalie_session_drills")
    .select("id, sort_order")
    .eq("session_id", one.data.session_id)
    .order("sort_order")
    .order("id");
  if (all.error) return done(all.error);

  const order = moveId(
    all.data.map((r) => r.id),
    row.data,
    direction,
  );
  // Number them 1..n so earlier ties (every block at 0) sort out too.
  for (const [i, blockId] of order.entries()) {
    const was = all.data.find((r) => r.id === blockId)!.sort_order;
    if (was === i + 1) continue;
    const { error } = await supabase
      .from("goalie_session_drills")
      .update({ sort_order: i + 1 })
      .eq("id", blockId);
    if (error) return done(error);
  }
  return done(null);
}

export async function removeBlock(id: string): Promise<FormState> {
  await requireParent();
  const row = rowId.safeParse(id);
  if (!row.success) return { message: FAILED };
  const supabase = await createClient();
  const { error } = await supabase
    .from("goalie_session_drills")
    .delete()
    .eq("id", row.data);
  return done(error);
}
