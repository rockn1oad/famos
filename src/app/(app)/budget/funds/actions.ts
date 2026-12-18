"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { FormState } from "@/app/(app)/budget/actions";
import { requireParent } from "@/lib/auth/dal";
import { isDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

const FAILED = "Couldn't save that. Try again.";

const amount = z.coerce
  .number("Enter an amount.")
  .positive("The amount must be above zero.")
  .max(1_000_000, "That amount is too high.");

const name = z
  .string()
  .trim()
  .min(1, "Enter what it is.")
  .max(160, "That name is too long.");

type DbError = { code: string; message: string } | null;

/** For plain buttons: log it and show the error page. */
function must(where: string, error: DbError) {
  if (!error) return;
  console.error(`${where} failed`, error.code, error.message);
  throw new Error(FAILED);
}

function done(where: string, error: DbError, message = "Saved."): FormState {
  if (error) {
    console.error(`${where} failed`, error.code, error.message);
    return { message: FAILED };
  }
  revalidatePath("/budget", "layout");
  return { ok: true, message };
}

export async function saveBalance(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const parsed = z
    .object({
      id: z.uuid(),
      saved: z.coerce
        .number("Enter the balance.")
        .min(-1_000_000)
        .max(10_000_000, "That amount is too high."),
      goal: z.union([z.literal("").transform(() => null), amount]),
    })
    .safeParse({
      id: formData.get("id"),
      saved: formData.get("saved") || undefined,
      goal: formData.get("goal") ?? "",
    });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };

  const { id, ...values } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase
    .from("finance_funds")
    .update(values)
    .eq("id", id);
  return done("saveBalance", error);
}

/** Adds an item to a fund, or edits one when there's an item id. */
export async function saveItem(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const parsed = z
    .object({
      id: z.uuid().optional(),
      fund_id: z.uuid().optional(),
      name,
      amount,
      due_date: z
        .string()
        .refine((v) => !v || isDate(v), "Pick a real date.")
        .transform((v) => v || null),
      when_label: z.string().trim().max(60, "That's too long."),
    })
    .safeParse({
      id: formData.get("id") ?? undefined,
      fund_id: formData.get("fund_id") ?? undefined,
      name: formData.get("name") ?? "",
      amount: formData.get("amount") || undefined,
      due_date: formData.get("due_date") ?? "",
      when_label: formData.get("when_label") ?? "",
    });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };
  const { id, fund_id, ...item } = parsed.data;

  const supabase = await createClient();
  if (id) {
    const { error } = await supabase.rpc("update_fund_item", {
      item: id,
      name: item.name,
      amount: item.amount,
      due_date: item.due_date ?? undefined,
      when_label: item.when_label,
    });
    return done("updateItem", error);
  }
  if (!fund_id) return { message: FAILED };
  const { data: last } = await supabase
    .from("finance_fund_items")
    .select("sort_order")
    .eq("fund_id", fund_id)
    .order("sort_order", { ascending: false })
    .limit(1);
  const { error } = await supabase.from("finance_fund_items").insert({
    ...item,
    when_label: item.when_label || null,
    fund_id,
    sort_order: (last?.[0]?.sort_order ?? -1) + 1,
  });
  return done("addItem", error, `Added ${item.name}.`);
}

export async function setItemPaid(formData: FormData) {
  await requireParent();
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_fund_item_paid", {
    item: z.uuid().parse(formData.get("id")),
    paid: formData.get("paid") === "true",
  });
  must("setItemPaid", error);
  revalidatePath("/budget", "layout");
}

export async function deleteItem(formData: FormData) {
  await requireParent();
  const supabase = await createClient();
  const { error } = await supabase
    .from("finance_fund_items")
    .delete()
    .eq("id", z.uuid().parse(formData.get("id")));
  must("deleteItem", error);
  revalidatePath("/budget", "layout");
}
