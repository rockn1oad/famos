"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { FormState } from "@/app/(app)/budget/actions";
import { requireParent } from "@/lib/auth/dal";
import { LOG_CATEGORIES, LOG_CATEGORY_KEYS } from "@/lib/money/categories";
import { createClient } from "@/lib/supabase/server";

const FAILED = "Couldn't save that. Try again.";

const ICONS = Object.fromEntries(
  LOG_CATEGORY_KEYS.map((k) => [k, LOG_CATEGORIES[k].icon]),
);

const rowSchema = z.object({
  id: z.uuid(),
  description: z.string().trim().min(1, "Enter a name.").max(300),
  category: z.enum(LOG_CATEGORY_KEYS).nullable(),
});

/** Save the name and category; with intent=approve, add it to the log too. */
export async function saveLine(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const parsed = rowSchema.safeParse({
    id: formData.get("id"),
    description: formData.get("description") ?? "",
    category: formData.get("category") || null,
  });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };
  const { id, ...values } = parsed.data;
  const approve = formData.get("intent") === "approve";
  if (approve && !values.category) return { message: "Pick a category first." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("finance_pending")
    .update(values)
    .eq("id", id)
    .eq("status", "pending");
  const failed =
    error ??
    (approve
      ? (await supabase.rpc("approve_pending", { icons: ICONS, item: id }))
          .error
      : null);
  if (failed) {
    console.error("saveLine failed", failed.code, failed.message);
    return { message: FAILED };
  }
  revalidatePath("/budget", "layout");
  return { ok: true };
}

export async function approveAll() {
  await requireParent();
  const supabase = await createClient();
  const { error } = await supabase.rpc("approve_pending", { icons: ICONS });
  if (error) throw new Error(error.message);
  revalidatePath("/budget", "layout");
}

/** "Not spending": a transfer, a refund, something not for the log. */
export async function dismissLine(formData: FormData) {
  await requireParent();
  const id = z.uuid().parse(formData.get("id"));
  const supabase = await createClient();
  const { error } = await supabase
    .from("finance_pending")
    .update({ status: "dismissed" })
    .eq("id", id)
    .eq("status", "pending");
  if (error) throw new Error(error.message);
  revalidatePath("/budget", "layout");
}
