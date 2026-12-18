"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { FormState } from "@/app/(app)/budget/actions";
import { requireParent } from "@/lib/auth/dal";
import { isDate } from "@/lib/dates";
import { LOG_CATEGORIES, LOG_CATEGORY_KEYS } from "@/lib/money/categories";
import { createClient } from "@/lib/supabase/server";

const FAILED = "Couldn't save that. Try again.";

const entrySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter what it was.")
    .max(300, "That's too long."),
  category: z.enum(LOG_CATEGORY_KEYS, "Pick a category."),
  amount: z.coerce
    .number("Enter an amount.")
    .positive("The amount must be above zero.")
    .max(1_000_000, "That amount is too high."),
  log_date: z.string().refine(isDate, "Pick a date."),
  note: z.string().trim().max(500, "That note is too long."),
});

const readEntry = (formData: FormData) =>
  entrySchema.safeParse({
    name: formData.get("name") ?? "",
    category: formData.get("category"),
    amount: formData.get("amount") || undefined,
    log_date: formData.get("log_date") ?? "",
    note: formData.get("note") ?? "",
  });

function refresh() {
  revalidatePath("/budget", "layout");
}

export async function addEntry(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const parsed = readEntry(formData);
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { error } = await supabase.rpc("add_log_entry", {
    ...parsed.data,
    on_card: formData.get("on_card") === "on",
    icon: LOG_CATEGORIES[parsed.data.category].icon,
  });
  if (error) {
    console.error("addEntry failed", error.code, error.message);
    return { message: FAILED };
  }
  refresh();
  return { ok: true, message: `Added ${parsed.data.name}.` };
}

export async function updateEntry(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const id = z.uuid().parse(formData.get("id"));
  const parsed = readEntry(formData);
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_log_entry", {
    entry: id,
    ...parsed.data,
  });
  if (error) {
    console.error("updateEntry failed", error.code, error.message);
    return { message: FAILED };
  }
  refresh();
  return { ok: true, message: "Saved." };
}

export async function deleteEntry(formData: FormData) {
  await requireParent();
  const id = z.uuid().parse(formData.get("id"));
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_log_entry", { entry: id });
  if (error) {
    console.error("deleteEntry failed", error.code, error.message);
    throw new Error(FAILED);
  }
  refresh();
}

/** One entry, or everything waiting on the card when there's no id. */
export async function settle(formData: FormData) {
  await requireParent();
  const id = z
    .uuid()
    .optional()
    .parse(formData.get("id") ?? undefined);
  const supabase = await createClient();
  const { error } = await supabase.rpc("settle_log_entries", { entry: id });
  if (error) {
    console.error("settle failed", error.code, error.message);
    throw new Error(FAILED);
  }
  refresh();
}
