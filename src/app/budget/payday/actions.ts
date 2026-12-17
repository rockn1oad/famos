"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireParent } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

/** Note that a transfer is set up at the bank (no amount clears it). */
export async function confirmTransfer(formData: FormData) {
  await requireParent();
  const id = z.uuid().parse(formData.get("id"));
  const amount = z.coerce
    .number()
    .positive()
    .nullable()
    .parse(formData.get("amount") || null);
  const supabase = await createClient();
  const { error } = await supabase
    .from("finance_funds")
    .update({ payday_confirmed: amount })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/budget/payday");
}
