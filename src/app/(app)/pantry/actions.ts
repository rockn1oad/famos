"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireParent } from "@/lib/auth/dal";
import { NEXT_STATUS, STATUSES } from "@/lib/pantry/status";
import { createClient } from "@/lib/supabase/server";

export type FormState = { message?: string; ok?: boolean };

const optional = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} is too long.`)
    .transform((v) => v || null);

const itemSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Give the item a name.")
    .max(120, "Keep the name under 120 characters."),
  quantity: optional(60, "Quantity"),
  notes: optional(500, "Notes"),
  locationId: z.guid("Pick where it's stored."),
  status: z.enum(STATUSES),
  perishable: z.boolean(),
});

/** Add an item (no id) or change one. Parents only. */
export async function saveItem(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const id = z.guid().safeParse(formData.get("id")).data;
  const parsed = itemSchema.safeParse({
    name: formData.get("name") ?? "",
    quantity: formData.get("quantity") ?? "",
    notes: formData.get("notes") ?? "",
    locationId: formData.get("locationId"),
    status: formData.get("status") ?? "ok",
    perishable: formData.get("perishable") === "on",
  });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };
  const { locationId, ...item } = parsed.data;

  const supabase = await createClient();
  const row = { ...item, location_id: locationId };
  const { error } = id
    ? await supabase.from("pantry_items").update(row).eq("id", id)
    : await supabase.from("pantry_items").insert(row);
  if (error) {
    console.error("saveItem failed", error.code, error.message);
    return { message: "Couldn't save that. Try again." };
  }

  revalidatePath("/pantry", "layout");
  if (id) redirect(`/pantry/${locationId}`);
  return { ok: true, message: `Added ${item.name}.` };
}

/** One tap on the status dot: in stock -> low -> out -> in stock. */
export async function cycleStatus(formData: FormData) {
  await requireParent();
  const { id, from } = z
    .object({ id: z.guid(), from: z.enum(STATUSES) })
    .parse({ id: formData.get("id"), from: formData.get("from") });

  const supabase = await createClient();
  // Only if it's still what the person saw, so two quick taps don't skip a step.
  const { error } = await supabase
    .from("pantry_items")
    .update({ status: NEXT_STATUS[from] })
    .eq("id", id)
    .eq("status", from);
  if (error) throw error;
  revalidatePath("/pantry", "layout");
}

export async function deleteItem(formData: FormData) {
  await requireParent();
  const { id, locationId } = z
    .object({ id: z.guid(), locationId: z.guid() })
    .parse({ id: formData.get("id"), locationId: formData.get("locationId") });

  const supabase = await createClient();
  const { error } = await supabase.from("pantry_items").delete().eq("id", id);
  if (error) throw error;
  revalidatePath("/pantry", "layout");
  redirect(`/pantry/${locationId}`);
}

const locationSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, "Give the place a name.")
    .max(60, "Keep the name under 60 characters."),
  icon: z
    .string()
    .trim()
    .max(8, "Use a single emoji for the icon.")
    .transform((v) => v || "📦"),
});

/** Add a storage place (no id) or rename one. Parents only. */
export async function saveLocation(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const id = z.guid().safeParse(formData.get("id")).data;
  const parsed = locationSchema.safeParse({
    label: formData.get("label") ?? "",
    icon: formData.get("icon") ?? "",
  });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  let error;
  if (id) {
    ({ error } = await supabase
      .from("pantry_locations")
      .update(parsed.data)
      .eq("id", id));
  } else {
    const { data: last } = await supabase
      .from("pantry_locations")
      .select("sort_order")
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    ({ error } = await supabase
      .from("pantry_locations")
      .insert({ ...parsed.data, sort_order: (last?.sort_order ?? -1) + 1 }));
  }
  if (error) {
    return {
      message:
        error.code === "23505"
          ? "You already have a place with that name."
          : "Couldn't save that. Try again.",
    };
  }
  revalidatePath("/pantry", "layout");
  return { ok: true, message: id ? "Saved." : `Added ${parsed.data.label}.` };
}

/** Delete a storage place, but only an empty one. */
export async function deleteLocation(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const id = z.guid().parse(formData.get("id"));
  const supabase = await createClient();
  const { error } = await supabase
    .from("pantry_locations")
    .delete()
    .eq("id", id);
  if (error) {
    return {
      message:
        error.code === "23503"
          ? "Move or remove the items stored there first."
          : "Couldn't delete that. Try again.",
    };
  }
  revalidatePath("/pantry", "layout");
  return { ok: true, message: "Deleted." };
}

/** Put a pantry item on the shopping list, unless it's already waiting there. */
export async function addToGroceryList(formData: FormData) {
  await requireParent();
  const id = z.guid().parse(formData.get("id"));
  const supabase = await createClient();

  const [item, waiting] = await Promise.all([
    supabase.from("pantry_items").select("name").eq("id", id).single(),
    supabase
      .from("grocery_items")
      .select("id")
      .eq("pantry_item_id", id)
      .eq("checked", false)
      .limit(1),
  ]);
  if (item.error) throw item.error;
  if (waiting.error) throw waiting.error;
  if (!waiting.data.length) {
    const { error } = await supabase
      .from("grocery_items")
      .insert({ name: item.data.name, source: "pantry", pantry_item_id: id });
    if (error) throw error;
  }
  revalidatePath("/pantry", "layout");
}
