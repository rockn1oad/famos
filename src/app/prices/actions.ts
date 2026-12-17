"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireParent } from "@/lib/auth/dal";
import { isDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export type FormState = { message?: string; ok?: boolean };

const text = (max: number, label: string) =>
  z
    .string()
    .trim()
    .min(1, `Enter the ${label}.`)
    .max(max, `That ${label} is too long.`);
const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "That's too long.")
    .transform((v) => v || null);

const priceSchema = z.object({
  item_name: text(160, "item"),
  store: text(60, "store"),
  price: z.coerce
    .number("Enter a price.")
    .positive("The price must be above zero.")
    .max(100_000, "That price is too high."),
  size: optional(200),
  noted_on: z.string().refine(isDate, "Pick a date."),
  on_sale: z.boolean(),
  price_only: z.boolean(),
});

export async function addPrice(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const parsed = priceSchema.safeParse({
    item_name: formData.get("item_name") ?? "",
    store: formData.get("store") ?? "",
    price: formData.get("price") ?? "",
    size: formData.get("size") ?? "",
    noted_on: formData.get("noted_on") ?? "",
    on_sale: formData.get("on_sale") === "on",
    price_only: formData.get("price_only") === "on",
  });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  // The budget category goes with the item: use the one it had last time.
  const { data: last } = await supabase
    .from("price_entries")
    .select("category_key")
    .eq("item_name", parsed.data.item_name)
    .not("category_key", "is", null)
    .order("noted_on", { ascending: false })
    .limit(1);
  const { error } = await supabase
    .from("price_entries")
    .insert({ ...parsed.data, category_key: last?.[0]?.category_key ?? null });
  if (error) {
    console.error("addPrice failed", error.code, error.message);
    return { message: "Couldn't save that. Try again." };
  }
  revalidatePath("/prices", "layout");
  return { ok: true, message: `Added ${parsed.data.item_name}.` };
}

/** Delete one row from a price book table. */
async function remove(
  table:
    "price_entries" | "price_links" | "price_watch_items" | "price_watch_links",
  formData: FormData,
) {
  await requireParent();
  const id = z.guid().parse(formData.get("id"));
  const supabase = await createClient();
  const { error } = await supabase.from(table).delete().eq("id", id);
  if (error) throw error;
  revalidatePath("/prices", "layout");
}

export async function deletePrice(formData: FormData) {
  await remove("price_entries", formData);
}
export async function deleteLink(formData: FormData) {
  await remove("price_links", formData);
}
export async function deleteWatchItem(formData: FormData) {
  await remove("price_watch_items", formData);
}
export async function deleteWatchLink(formData: FormData) {
  await remove("price_watch_links", formData);
}

/** "On the list, call this item X": replaces any earlier link for X. */
export async function addLink(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const parsed = z
    .object({ name: text(160, "name"), price_name: text(160, "item") })
    .safeParse({
      name: formData.get("name") ?? "",
      price_name: formData.get("price_name"),
    });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  // The unique index ignores case, so clear an old link the same way.
  const pattern = parsed.data.name.replace(/[\\%_]/g, "\\$&");
  const cleared = await supabase
    .from("price_links")
    .delete()
    .ilike("name", pattern);
  const { error } = cleared.error
    ? cleared
    : await supabase.from("price_links").insert(parsed.data);
  if (error) return { message: "Couldn't save that. Try again." };
  revalidatePath("/prices", "layout");
  return { ok: true, message: `Linked "${parsed.data.name}".` };
}

export async function addWatchItem(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const parsed = z
    .object({
      item_name: text(160, "item"),
      usual_quantity: z
        .string()
        .trim()
        .transform((v) => (v ? Number(v) : null))
        .refine(
          (v) => v === null || (Number.isInteger(v) && v > 0),
          "Quantity must be a whole number.",
        ),
      notes: optional(500),
    })
    .safeParse({
      item_name: formData.get("item_name") ?? "",
      usual_quantity: formData.get("usual_quantity") ?? "",
      notes: formData.get("notes") ?? "",
    });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { error } = await supabase
    .from("price_watch_items")
    .insert(parsed.data);
  if (error) return { message: "Couldn't save that. Try again." };
  revalidatePath("/prices/watch");
  return { ok: true, message: `Watching ${parsed.data.item_name}.` };
}

export async function addWatchLink(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const parsed = z
    .object({
      watch_item_id: z.guid(),
      label: optional(60),
      url: z.url({ protocol: /^https?$/, error: "Paste a full web address." }),
    })
    .safeParse({
      watch_item_id: formData.get("watch_item_id"),
      label: formData.get("label") ?? "",
      url: String(formData.get("url") ?? "").trim(),
    });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { error } = await supabase
    .from("price_watch_links")
    .insert(parsed.data);
  if (error) return { message: "Couldn't save that. Try again." };
  revalidatePath("/prices/watch");
  return { ok: true };
}
