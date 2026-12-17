"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireParent } from "@/lib/auth/dal";
import { driveWindow, KINDS } from "@/lib/calendar/rules";
import { isDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export type FormState = { message?: string; ok?: boolean };

const FAILED = "Couldn't save that. Try again.";

function done(error: { code?: string; message: string } | null): FormState {
  if (error) {
    console.error("calendar change failed", error.code, error.message);
    return {
      message:
        error.code === "23505"
          ? "There's already a place with that name."
          : FAILED,
    };
  }
  revalidatePath("/calendar");
  return { ok: true, message: "Saved." };
}

const blank = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === "" || v == null ? null : v), schema.nullable());

const count = blank(
  z.coerce
    .number("Whole minutes.")
    .int("Whole minutes.")
    .min(0, "Check the minutes.")
    .max(1440, "Check the minutes."),
);

export async function saveEvent(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const supabase = await createClient();
  const id = z.uuid().safeParse(formData.get("id"));
  if (formData.get("remove")) {
    if (!id.success) return { message: FAILED };
    const { error } = await supabase
      .from("calendar_events")
      .delete()
      .eq("id", id.data);
    return done(error);
  }

  const parsed = z
    .object({
      kind: z.enum(KINDS.map((k) => k.key)),
      title: z.string().trim().min(1, "Enter a title.").max(200),
      start_date: z.string().refine(isDate, "Pick a date."),
      end_date: blank(z.string().refine(isDate, "Check the end date.")),
      start_time: blank(z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/)),
      place_id: blank(z.uuid()),
      who: z.array(z.uuid()),
      driver_id: blank(z.uuid()),
      arrive_early_min: count,
      arrive_early_max: count,
      travel_min: count,
      travel_max: count,
      detail: blank(z.string().trim().max(500)),
      note: blank(z.string().trim().max(2000)),
    })
    .safeParse({
      ...Object.fromEntries(formData),
      who: formData.getAll("who"),
    });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };

  const row = {
    ...parsed.data,
    end_date: parsed.data.end_date ?? parsed.data.start_date,
  };
  if (row.end_date < row.start_date) {
    return { message: "It ends before it starts." };
  }
  // One number in a pair means both.
  row.arrive_early_min ??= row.arrive_early_max;
  row.arrive_early_max ??= row.arrive_early_min;
  row.travel_min ??= row.travel_max;
  row.travel_max ??= row.travel_min;
  // No drive time typed: use the saved place's usual one.
  if (row.place_id && row.travel_min === null) {
    const place = await supabase
      .from("calendar_places")
      .select("drive_minutes")
      .eq("id", row.place_id)
      .single();
    if (place.error) return done(place.error);
    if (place.data.drive_minutes) {
      const window = driveWindow(place.data.drive_minutes);
      row.travel_min = window.min;
      row.travel_max = window.max;
    }
  }

  const { error } = await (id.success
    ? supabase.from("calendar_events").update(row).eq("id", id.data)
    : supabase.from("calendar_events").insert(row));
  return done(error);
}

export async function savePlace(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const supabase = await createClient();
  const id = z.uuid().safeParse(formData.get("id"));
  if (formData.get("remove")) {
    if (!id.success) return { message: FAILED };
    const { error } = await supabase
      .from("calendar_places")
      .delete()
      .eq("id", id.data);
    return done(error);
  }
  const parsed = z
    .object({
      name: z.string().trim().min(1, "Enter a name.").max(120),
      address: blank(z.string().trim().max(300)),
      notes: blank(z.string().trim().max(2000)),
      drive_minutes: blank(
        z.coerce.number().int("Whole minutes.").min(1).max(1440),
      ),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };
  const { error } = await (id.success
    ? supabase.from("calendar_places").update(parsed.data).eq("id", id.data)
    : supabase.from("calendar_places").insert(parsed.data));
  return done(error);
}
