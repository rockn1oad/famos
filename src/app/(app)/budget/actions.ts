"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireParent } from "@/lib/auth/dal";
import { isDate, today } from "@/lib/dates";
import { BILL_TYPES, CYCLES } from "@/lib/money/plan";
import { createClient } from "@/lib/supabase/server";

export type FormState = { message?: string; ok?: boolean };

const amount = z.coerce
  .number("Enter an amount.")
  .min(0, "The amount can't be negative.")
  .max(1_000_000, "That amount is too high.");

const FAILED = "Couldn't save that. Try again.";

function fail(where: string, error: { code: string; message: string }) {
  console.error(`${where} failed`, error.code, error.message);
  return { message: FAILED };
}

function saved(message: string): FormState {
  revalidatePath("/budget", "layout");
  return { ok: true, message };
}

export async function setBillPaid(formData: FormData) {
  await requireParent();
  const parsed = z
    .object({ id: z.uuid(), paid: z.enum(["true", "false"]) })
    .parse({ id: formData.get("id"), paid: formData.get("paid") });

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_bill_paid", {
    bill: parsed.id,
    paid: parsed.paid === "true",
  });
  if (error) {
    fail("setBillPaid", error);
    throw new Error(FAILED);
  }
  revalidatePath("/budget", "layout");
}

export async function changeAmount(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const parsed = z
    .object({
      kind: z.enum(["bill", "income"]),
      id: z.uuid(),
      amount,
      effective: z.string().refine(isDate, "Pick a date."),
      note: z.string().trim().max(200, "That note is too long."),
    })
    .safeParse({
      kind: formData.get("kind"),
      id: formData.get("id"),
      amount: formData.get("amount") || undefined,
      effective: formData.get("effective") || today(),
      note: formData.get("note") ?? "",
    });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_finance_amount", {
    kind: parsed.data.kind,
    target: parsed.data.id,
    new_amount: parsed.data.amount,
    effective: parsed.data.effective,
    note: parsed.data.note,
  });
  if (error) return fail("changeAmount", error);
  return saved("Saved.");
}

/** "Use what the bank took": the same change, from a single button. */
export async function matchBill(formData: FormData) {
  const result = await changeAmount({}, formData);
  if (!result.ok) throw new Error(result.message ?? FAILED);
}

export async function addBill(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const parsed = z
    .object({
      name: z
        .string()
        .trim()
        .min(1, "Enter the name.")
        .max(120, "That name is too long."),
      type: z.enum(BILL_TYPES),
      monthly: amount,
      due_day: z.coerce
        .number()
        .int("Use a whole day.")
        .min(0, "Use a day from 1 to 31.")
        .max(31, "Use a day from 1 to 31."),
      fund_id: z.uuid().nullable(),
    })
    .safeParse({
      name: formData.get("name") ?? "",
      type: formData.get("type"),
      monthly: formData.get("monthly") || undefined,
      due_day: formData.get("due_day") || 0,
      fund_id: formData.get("fund_id") || null,
    });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { data: last } = await supabase
    .from("finance_bills")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1);
  const { error } = await supabase
    .from("finance_bills")
    .insert({ ...parsed.data, sort_order: (last?.[0]?.sort_order ?? -1) + 1 });
  if (error) return fail("addBill", error);
  return saved(`Added ${parsed.data.name}.`);
}

export async function saveBudget(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const me = await requireParent();
  const parsed = z
    .object({
      amount: amount.positive("The budget must be above zero."),
      goal: amount,
      cycle: z.enum(CYCLES),
      anchor_date: z.string().refine(isDate, "Pick a date."),
    })
    .safeParse({
      amount: formData.get("amount") || undefined,
      goal: formData.get("goal") || undefined,
      cycle: formData.get("cycle"),
      anchor_date: formData.get("anchor_date"),
    });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { data: before } = await supabase
    .from("budget_settings")
    .select("cycle, anchor_date")
    .maybeSingle();
  // A new cycle length starts today, unless a start day was picked too.
  if (
    before &&
    before.cycle !== parsed.data.cycle &&
    before.anchor_date === parsed.data.anchor_date
  ) {
    parsed.data.anchor_date = today();
  }
  const { error } = await supabase
    .from("budget_settings")
    .upsert({ family_id: me.family_id, ...parsed.data });
  if (error) return fail("saveBudget", error);
  return saved("Saved.");
}

/** A budget category belongs to the item, so it applies to all its prices. */
export async function setItemCategory(formData: FormData) {
  await requireParent();
  const parsed = z
    .object({ item_name: z.string().min(1).max(160), category_key: z.string() })
    .parse({
      item_name: formData.get("item_name"),
      category_key: formData.get("category_key"),
    });

  if (!parsed.category_key) return;

  const supabase = await createClient();
  const { error } = await supabase
    .from("price_entries")
    .update({ category_key: parsed.category_key })
    .eq("item_name", parsed.item_name);
  if (error) {
    fail("setItemCategory", error);
    throw new Error(FAILED);
  }
  revalidatePath("/budget", "layout");
}

export async function saveTargets(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const rows = z
    .array(
      z.object({
        id: z.uuid(),
        target_pct: z.coerce
          .number("Enter a percentage.")
          .min(0, "Percentages go from 0 to 100.")
          .max(100, "Percentages go from 0 to 100."),
      }),
    )
    .safeParse(
      [...formData.entries()]
        .filter(([name]) => name.startsWith("target:"))
        .map(([name, value]) => ({ id: name.slice(7), target_pct: value })),
    );
  if (!rows.success) return { message: rows.error.issues[0]?.message };

  const supabase = await createClient();
  const { data: before, error: readError } = await supabase
    .from("budget_categories")
    .select("id, target_pct");
  if (readError) return fail("saveTargets", readError);
  for (const row of rows.data) {
    if (before.find((b) => b.id === row.id)?.target_pct === row.target_pct)
      continue;
    const { error } = await supabase
      .from("budget_categories")
      .update({ target_pct: row.target_pct })
      .eq("id", row.id);
    if (error) return fail("saveTargets", error);
  }
  return saved("Saved.");
}

/** Start the card's owed balance again from what the card says today. */
export async function saveCardBalance(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const parsed = z.coerce
    .number("Enter what's owed.")
    .min(-1_000_000, "That amount is too low.")
    .max(1_000_000, "That amount is too high.")
    .safeParse(formData.get("owed") || undefined);
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { error } = await supabase.from("finance_sync_state").upsert(
    [
      { key: "card_balance_as_of", value: today() },
      { key: "card_balance_at_as_of", value: String(parsed.data) },
      // Stops the old-data import running again over it.
      { key: "famos_import", value: new Date().toISOString() },
    ],
    { onConflict: "family_id,key" },
  );
  if (error) return fail("saveCardBalance", error);
  return saved("Saved.");
}
