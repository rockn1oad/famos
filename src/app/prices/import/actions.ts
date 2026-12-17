"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireParent } from "@/lib/auth/dal";
import { isDate } from "@/lib/dates";
import { fetchPrices } from "@/lib/prices/fetch";
import { nameKey } from "@/lib/prices/price";
import { guessCategory, parseCostcoReceipt } from "@/lib/receipts/costco";
import { pdfText } from "@/lib/receipts/pdf";
import { createClient } from "@/lib/supabase/server";

const MAX_BYTES = 4 * 1024 * 1024;

export type Preview = {
  date: string;
  items: {
    name: string;
    receiptName: string;
    price: number;
    size: string | null;
    duplicate: boolean;
  }[];
  tax: number | null;
  total: number | null;
  subtotal: number | null;
  imported: boolean;
};

export type ReadState = { message?: string; preview?: Preview };

/** Read an uploaded receipt and return it for review. Saves nothing. */
export async function readReceipt(
  _prev: ReadState,
  formData: FormData,
): Promise<ReadState> {
  await requireParent();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { message: "Choose the receipt PDF." };
  }
  if (file.size > MAX_BYTES) return { message: "That file is over 4 MB." };

  // Held in memory only: the PDF has a member number and card digits on it.
  let parsed;
  try {
    parsed = parseCostcoReceipt(
      await pdfText(new Uint8Array(await file.arrayBuffer())),
    );
  } catch (error) {
    console.error("readReceipt failed", (error as Error).name);
    return { message: "Couldn't read that file as a PDF." };
  }
  const { date } = parsed;
  if (!date || !isDate(date)) {
    return { message: "No purchase date found. Is it a Costco receipt PDF?" };
  }
  if (!parsed.items.length) return { message: "No items found in that file." };

  const supabase = await createClient();
  const [entries, aliases, receipts] = await Promise.all([
    fetchPrices(supabase),
    supabase.from("price_name_aliases").select("receipt_name, nickname"),
    supabase.from("costco_receipts").select("total").eq("receipt_date", date),
  ]);
  if (aliases.error) throw aliases.error;
  if (receipts.error) throw receipts.error;

  const nicknames = new Map(
    aliases.data.map((a) => [nameKey(a.receipt_name), a.nickname]),
  );
  // Same day and same price is almost certainly the same purchase, however
  // the name was typed.
  const sameDay = entries.filter((e) => e.noted_on === date);

  return {
    preview: {
      date,
      items: parsed.items.map((item) => {
        const name = nicknames.get(nameKey(item.name)) ?? item.name;
        return {
          name,
          receiptName: item.name,
          price: item.price,
          size: item.size,
          duplicate: sameDay.some(
            (e) =>
              Math.abs(e.price - item.price) < 0.005 ||
              nameKey(e.item_name) === nameKey(name),
          ),
        };
      }),
      tax: parsed.tax,
      total: parsed.total,
      subtotal: parsed.subtotal,
      imported: receipts.data.some((r) => r.total === parsed.total),
    },
  };
}

const importSchema = z.object({
  date: z.string().refine(isDate),
  total: z.number().positive().nullable(),
  tax: z.number().min(0).max(100_000).nullable(),
  items: z
    .array(
      z.object({
        name: z.string().trim().min(1, "Every item needs a name.").max(160),
        receiptName: z.string().min(1).max(160),
        price: z.number().positive("Prices must be above zero.").max(100_000),
        size: z.string().max(200).nullable(),
      }),
    )
    .max(300),
});

export type ImportState = { message?: string; added?: number };

/** Save the reviewed lines as prices, and remember any new names. */
export async function importReceipt(input: unknown): Promise<ImportState> {
  await requireParent();
  const parsed = importSchema.safeParse(input);
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };
  const { date, total, tax, items } = parsed.data;

  const supabase = await createClient();
  const entries = await fetchPrices(supabase);
  const rows: {
    item_name: string;
    store: string;
    price: number;
    size: string | null;
    noted_on: string;
    category_key: string | null;
    receipt_name: string | null;
  }[] = items.map((item) => ({
    item_name: item.name,
    store: "Costco",
    price: item.price,
    size: item.size,
    noted_on: date,
    category_key: guessCategory(item.receiptName),
    receipt_name: item.receiptName,
  }));
  // Tax is its own line, or spending totals would fall short.
  const taxLogged = entries.some(
    (e) =>
      e.noted_on === date && e.item_name === "Sales Tax" && e.price === tax,
  );
  if (tax && !taxLogged) {
    rows.push({
      item_name: "Sales Tax",
      store: "Costco",
      price: tax,
      size: null,
      noted_on: date,
      category_key: null,
      receipt_name: null,
    });
  }

  // One statement: every line saves or none do.
  if (rows.length) {
    const { error } = await supabase.from("price_entries").insert(rows);
    if (error) {
      console.error("importReceipt failed", error.code, error.message);
      return { message: "Couldn't save the receipt. Nothing was added." };
    }
  }

  if (total) {
    const { error } = await supabase.from("costco_receipts").upsert(
      { receipt_date: date, total },
      {
        onConflict: "family_id,receipt_date,kind,total",
        ignoreDuplicates: true,
      },
    );
    if (error) console.error("receipt not recorded", error.code);
  }

  // A renamed line: use that name for it next time.
  for (const item of items) {
    if (nameKey(item.name) === nameKey(item.receiptName)) continue;
    const pattern = item.receiptName.replace(/[\\%_]/g, "\\$&");
    const cleared = await supabase
      .from("price_name_aliases")
      .delete()
      .ilike("receipt_name", pattern);
    if (cleared.error) continue;
    const { error } = await supabase
      .from("price_name_aliases")
      .insert({ receipt_name: item.receiptName, nickname: item.name });
    if (error) console.error("nickname not saved", error.code);
  }

  revalidatePath("/prices", "layout");
  return { added: rows.length };
}
