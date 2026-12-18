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
  staple: z.boolean(),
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
    staple: formData.get("staple") === "on",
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
  if (id) redirect(`/pantry?place=${locationId}`);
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
  redirect(`/pantry?place=${locationId}`);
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

/**
 * Set an item's status from the tiles. Out puts it on the shopping list (if
 * it isn't already there); back in stock takes it off again, but only if it
 * was put there from the pantry and hasn't been bought yet.
 */
export async function setStatus(id: string, status: string) {
  await requireParent();
  const parsed = z
    .object({ id: z.guid(), status: z.enum(STATUSES) })
    .parse({ id, status });

  const supabase = await createClient();
  const { data: item, error } = await supabase
    .from("pantry_items")
    .update({ status: parsed.status })
    .eq("id", parsed.id)
    .select("name, staple")
    .single();
  if (error) throw error;

  // Only staples go on the list by themselves; the rest wait for the cart button.
  if (parsed.status === "out" && item.staple) {
    const waiting = await supabase
      .from("grocery_items")
      .select("id")
      .eq("pantry_item_id", parsed.id)
      .eq("checked", false)
      .limit(1);
    if (waiting.error) throw waiting.error;
    if (!waiting.data.length) {
      const added = await supabase.from("grocery_items").insert({
        name: item.name,
        source: "pantry",
        pantry_item_id: parsed.id,
      });
      if (added.error) throw added.error;
    }
  } else if (parsed.status === "ok") {
    const removed = await supabase
      .from("grocery_items")
      .delete()
      .eq("pantry_item_id", parsed.id)
      .eq("source", "pantry")
      .eq("checked", false);
    if (removed.error) throw removed.error;
  }
  revalidatePath("/pantry", "layout");
  revalidatePath("/grocery");
}

const PHOTO_BUCKET = "pantry-images";
// The page shrinks photos before sending, so real ones are far below this.
const MAX_PHOTO_BYTES = 1_500_000;

/** Give an item a photo (replacing any old one). Parents only. */
export async function savePhoto(formData: FormData): Promise<FormState> {
  const me = await requireParent();
  const id = z.guid().safeParse(formData.get("id"));
  const photo = formData.get("photo");
  if (
    !id.success ||
    !(photo instanceof File) ||
    photo.type !== "image/jpeg" ||
    photo.size === 0 ||
    photo.size > MAX_PHOTO_BYTES
  ) {
    return { message: "That photo couldn't be used. Try another one." };
  }

  const supabase = await createClient();
  const before = await supabase
    .from("pantry_items")
    .select("photo_path")
    .eq("id", id.data)
    .single();
  if (before.error) return { message: "Couldn't save the photo. Try again." };

  // A new name each time, so no cache can show the previous photo.
  const path = `${me.family_id}/${id.data}-${Date.now()}.jpg`;
  const upload = await supabase.storage
    .from(PHOTO_BUCKET)
    .upload(path, photo, { contentType: "image/jpeg" });
  if (upload.error) {
    console.error("pantry photo upload failed", upload.error.message);
    return { message: "Couldn't save the photo. Try again." };
  }
  const { error } = await supabase
    .from("pantry_items")
    .update({ photo_path: path })
    .eq("id", id.data);
  if (error) {
    await supabase.storage.from(PHOTO_BUCKET).remove([path]);
    return { message: "Couldn't save the photo. Try again." };
  }
  if (before.data.photo_path) {
    const removed = await supabase.storage
      .from(PHOTO_BUCKET)
      .remove([before.data.photo_path]);
    if (removed.error) {
      console.error("old pantry photo not removed", removed.error.message);
    }
  }
  revalidatePath("/pantry", "layout");
  return { ok: true, message: "Photo saved." };
}

/** Back to the guessed picture. */
export async function removePhoto(id: string) {
  await requireParent();
  const itemId = z.guid().parse(id);
  const supabase = await createClient();
  const before = await supabase
    .from("pantry_items")
    .select("photo_path")
    .eq("id", itemId)
    .single();
  if (before.error) throw before.error;
  const { error } = await supabase
    .from("pantry_items")
    .update({ photo_path: null })
    .eq("id", itemId);
  if (error) throw error;
  if (before.data.photo_path) {
    await supabase.storage.from(PHOTO_BUCKET).remove([before.data.photo_path]);
  }
  revalidatePath("/pantry", "layout");
}

/** Move an item to another place (drag and drop). Parents only. */
export async function moveItem(id: string, locationId: string) {
  await requireParent();
  const parsed = z
    .object({ id: z.guid(), locationId: z.guid() })
    .parse({ id, locationId });
  const supabase = await createClient();
  const { error } = await supabase
    .from("pantry_items")
    .update({ location_id: parsed.locationId })
    .eq("id", parsed.id);
  if (error) throw error;
  revalidatePath("/pantry", "layout");
}

/** How many there are, as written ("2 bags", "half a jar"). Empty clears it. */
export async function setQuantity(id: string, quantity: string) {
  await requireParent();
  const parsed = z
    .object({
      id: z.guid(),
      quantity: z
        .string()
        .trim()
        .max(60)
        .transform((v) => v || null),
    })
    .parse({ id, quantity });
  const supabase = await createClient();
  const { error } = await supabase
    .from("pantry_items")
    .update({ quantity: parsed.quantity })
    .eq("id", parsed.id);
  if (error) throw error;
  revalidatePath("/pantry", "layout");
}

/** Put an item on the shopping list, or take it off (if not yet bought). */
export async function setOnList(id: string, on: boolean) {
  await requireParent();
  const parsed = z.object({ id: z.guid(), on: z.boolean() }).parse({ id, on });
  const supabase = await createClient();

  if (parsed.on) {
    const [item, waiting] = await Promise.all([
      supabase.from("pantry_items").select("name").eq("id", parsed.id).single(),
      supabase
        .from("grocery_items")
        .select("id")
        .eq("pantry_item_id", parsed.id)
        .eq("checked", false)
        .limit(1),
    ]);
    if (item.error) throw item.error;
    if (waiting.error) throw waiting.error;
    if (!waiting.data.length) {
      const { error } = await supabase.from("grocery_items").insert({
        name: item.data.name,
        source: "pantry",
        pantry_item_id: parsed.id,
      });
      if (error) throw error;
    }
  } else {
    const { error } = await supabase
      .from("grocery_items")
      .delete()
      .eq("pantry_item_id", parsed.id)
      .eq("checked", false);
    if (error) throw error;
  }
  revalidatePath("/pantry", "layout");
  revalidatePath("/grocery");
}

/** The little settings sheet on a tile. Parents only. */
export async function saveSettings(
  id: string,
  settings: { staple: boolean; perishable: boolean; priceName: string },
) {
  await requireParent();
  const parsed = z
    .object({
      id: z.guid(),
      staple: z.boolean(),
      perishable: z.boolean(),
      priceName: z
        .string()
        .trim()
        .max(160)
        .transform((v) => v || null),
    })
    .parse({ id, ...settings });
  const supabase = await createClient();
  const { error } = await supabase
    .from("pantry_items")
    .update({
      staple: parsed.staple,
      perishable: parsed.perishable,
      price_name: parsed.priceName,
    })
    .eq("id", parsed.id);
  if (error) throw error;
  revalidatePath("/pantry", "layout");
}

/** Hide an item we don't want to buy for a while, or bring it back. */
export async function setArchived(id: string, archived: boolean) {
  await requireParent();
  const parsed = z
    .object({ id: z.guid(), archived: z.boolean() })
    .parse({ id, archived });
  const supabase = await createClient();
  const { error } = await supabase
    .from("pantry_items")
    .update({ archived: parsed.archived })
    .eq("id", parsed.id);
  if (error) throw error;
  if (parsed.archived) {
    const removed = await supabase
      .from("grocery_items")
      .delete()
      .eq("pantry_item_id", parsed.id)
      .eq("source", "pantry")
      .eq("checked", false);
    if (removed.error) throw removed.error;
  }
  revalidatePath("/pantry", "layout");
  revalidatePath("/grocery");
}
