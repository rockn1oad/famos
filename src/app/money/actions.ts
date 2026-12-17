"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireParent, requireProfile } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

export type FormState = { message?: string; ok?: boolean };

const FAILED = "Couldn't save that. Try again.";

const amount = z.coerce
  .number("Enter an amount.")
  .min(-100_000, "Check the amount.")
  .max(100_000, "Check the amount.");

const schema = z.discriminatedUnion("what", [
  z.object({
    what: z.enum(["save", "spend"]),
    person: z.uuid(),
    amount: amount.positive("Enter an amount above zero."),
    note: z.string().trim().max(200),
  }),
  z.object({
    what: z.enum(["adjust", "deposit", "balance", "rate"]),
    person: z.uuid(),
    amount,
    note: z.string().trim().max(200),
  }),
  z.object({ what: z.literal("payout"), person: z.uuid() }),
]);

/** Every change to someone's money. The database checks who may do which. */
export async function changeMoney(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireProfile();
  const parsed = schema.safeParse({
    what: formData.get("what"),
    person: formData.get("person"),
    amount: formData.get("amount") || undefined,
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const v = parsed.data;
  const { person } = v;
  const { error } = await (v.what === "payout"
    ? supabase.rpc("pay_out_allowance", { person })
    : v.what === "save" || v.what === "spend"
      ? supabase.rpc("transfer_money", {
          person,
          to_savings: v.what === "save",
          amount: v.amount,
          note: v.note,
        })
      : v.what === "adjust"
        ? supabase.rpc("adjust_allowance", {
            person,
            amount: v.amount,
            reason: v.note,
          })
        : v.what === "deposit"
          ? supabase.rpc("deposit_savings", {
              person,
              amount: v.amount,
              note: v.note,
            })
          : v.what === "balance"
            ? supabase.rpc("set_savings_balance", {
                person,
                balance: v.amount,
                note: v.note,
              })
            : supabase.rpc("set_savings_rate", { person, rate: v.amount }));
  if (error) {
    console.error("changeMoney failed", v.what, error.code, error.message);
    if (error.code !== "23514") return { message: FAILED };
    return {
      message:
        v.what === "save" || v.what === "spend"
          ? "There isn't that much money."
          : "Check the amount.",
    };
  }
  revalidatePath("/money");
  return { ok: true, message: "Done." };
}

/** Claim a job, say it's done, or (parents) answer it. */
export async function moveJob(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireProfile();
  const parsed = z
    .object({
      job: z.uuid(),
      step: z.enum(["claim", "finish", "pay", "return", "reopen"]),
      note: z.string().trim().max(200),
    })
    .safeParse({
      job: formData.get("job"),
      step: formData.get("step"),
      note: formData.get("note") ?? "",
    });
  if (!parsed.success) return { message: FAILED };
  const { job, step, note } = parsed.data;

  const me = await requireProfile();
  const supabase = await createClient();
  const { error } = await (step === "claim"
    ? supabase.rpc("claim_job", { job, person: me.id })
    : step === "finish"
      ? supabase.rpc("finish_job", { job })
      : supabase.rpc("review_job", { job, decision: step, note }));
  if (error) {
    console.error("moveJob failed", error.code, error.message);
    return { message: "That job has changed. Refresh and try again." };
  }
  revalidatePath("/money/jobs");
  return { ok: true };
}

export async function saveJob(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const parsed = z
    .object({
      name: z.string().trim().min(1, "Enter a name.").max(200),
      icon: z.string().trim().max(16),
      pay: z.coerce
        .number("Enter the pay.")
        .min(0.01, "Check the pay.")
        .max(10_000, "Check the pay."),
      time_estimate: z.string().trim().max(60),
      visible_to: z.union([z.uuid(), z.literal("")]),
      repeatable: z.boolean(),
      active: z.boolean(),
    })
    .safeParse({
      name: formData.get("name") ?? "",
      icon: formData.get("icon") ?? "",
      pay: formData.get("pay") || undefined,
      time_estimate: formData.get("time_estimate") ?? "",
      visible_to: formData.get("visible_to") ?? "",
      repeatable: formData.get("repeatable") === "on",
      active: formData.get("active") === "on",
    });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };

  const row = {
    ...parsed.data,
    icon: parsed.data.icon || "💰",
    time_estimate: parsed.data.time_estimate || null,
    visible_to: parsed.data.visible_to || null,
  };
  const supabase = await createClient();
  const id = z.uuid().safeParse(formData.get("id"));
  const { error } = await (id.success
    ? supabase.from("bonus_jobs").update(row).eq("id", id.data)
    : supabase.from("bonus_jobs").insert(row));
  if (error) {
    console.error("saveJob failed", error.code, error.message);
    return { message: FAILED };
  }
  revalidatePath("/money/jobs");
  return { ok: true, message: "Saved." };
}
