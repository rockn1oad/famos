"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { FormState } from "@/app/(app)/budget/actions";
import { requireParent } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

const FAILED = "Couldn't save that. Try again.";

const amount = z.coerce
  .number("Enter a cost.")
  .positive("The cost must be above zero.")
  .max(1_000_000, "That cost is too high.");

function must(where: string, error: { code: string; message: string } | null) {
  if (!error) return;
  console.error(`${where} failed`, error.code, error.message);
  throw new Error(FAILED);
}

export async function addDecision(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const parsed = z
    .object({
      name: z
        .string()
        .trim()
        .min(1, "Enter what it is.")
        .max(160, "That name is too long."),
      estimated_cost: z.union([z.literal("").transform(() => null), amount]),
      note: z
        .string()
        .trim()
        .max(300, "That note is too long.")
        .transform((v) => v || null),
    })
    .safeParse({
      name: formData.get("name") ?? "",
      estimated_cost: formData.get("estimated_cost") ?? "",
      note: formData.get("note") ?? "",
    });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { data: last } = await supabase
    .from("finance_decisions")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1);
  const { error } = await supabase
    .from("finance_decisions")
    .insert({ ...parsed.data, sort_order: (last?.[0]?.sort_order ?? -1) + 1 });
  if (error) {
    console.error("addDecision failed", error.code, error.message);
    return { message: FAILED };
  }
  revalidatePath("/budget/decisions");
  return { ok: true, message: `Added ${parsed.data.name}.` };
}

export async function setSource(formData: FormData) {
  await requireParent();
  const supabase = await createClient();
  const { error } = await supabase
    .from("finance_decisions")
    .update({
      funding_source: String(formData.get("funding_source") ?? "") || null,
    })
    .eq("id", z.uuid().parse(formData.get("id")));
  must("setSource", error);
  revalidatePath("/budget/decisions");
}

export async function buy(formData: FormData) {
  await requireParent();
  const supabase = await createClient();
  const { error } = await supabase.rpc("buy_decision", {
    decision: z.uuid().parse(formData.get("id")),
    cost: amount.parse(formData.get("cost") || undefined),
    on_card: formData.get("on_card") === "on",
  });
  must("buy", error);
  revalidatePath("/budget", "layout");
}

export async function dropDecision(formData: FormData) {
  await requireParent();
  const supabase = await createClient();
  const { error } = await supabase
    .from("finance_decisions")
    .delete()
    .eq("id", z.uuid().parse(formData.get("id")));
  must("dropDecision", error);
  revalidatePath("/budget/decisions");
}
