"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireParent } from "@/lib/auth/dal";
import { isDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export type FormState = { message?: string; ok?: boolean };

const FAILED = "Couldn't save that. Try again.";

const pick = <const T extends [string, ...string[]]>(values: T) =>
  z.preprocess(
    (v) => (v === "" || v == null ? null : v),
    z.enum(values).nullable(),
  );

/** Add a note, sort or change one, or delete it. */
export async function saveNote(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const supabase = await createClient();
  const id = z.uuid().safeParse(formData.get("id"));
  let error;
  if (formData.get("remove")) {
    if (!id.success) return { message: FAILED };
    ({ error } = await supabase.from("focus_notes").delete().eq("id", id.data));
  } else {
    const parsed = z
      .object({
        profile_id: z.uuid(),
        body: z.string().trim().min(1, "Write the note.").max(2000),
        note_date: z.string().refine(isDate, "Pick a date."),
        kind: z.enum(["train", "talk"]),
        area: z
          .string()
          .trim()
          .max(40)
          .transform((v) => v || null),
        priority: pick(["high", "medium", "low"]),
        status: z.enum(["new", "working", "improving", "solved"]),
      })
      .safeParse({
        profile_id: formData.get("profile_id"),
        body: formData.get("body") ?? "",
        note_date: formData.get("note_date"),
        kind: formData.get("kind"),
        area: formData.get("area") ?? "",
        priority: formData.get("priority"),
        status: formData.get("status") ?? "new",
      });
    if (!parsed.success) return { message: parsed.error.issues[0]?.message };
    ({ error } = id.success
      ? await supabase.from("focus_notes").update(parsed.data).eq("id", id.data)
      : await supabase.from("focus_notes").insert(parsed.data));
  }
  if (error) {
    console.error("saveNote failed", error.code, error.message);
    return { message: FAILED };
  }
  revalidatePath("/focus");
  return { ok: true, message: "Saved." };
}
