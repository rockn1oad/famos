import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { deleteItem } from "@/app/(app)/pantry/actions";
import { ItemForm } from "@/app/(app)/pantry/item-form";
import { Button } from "@/components/ui/button";
import { requireParent } from "@/lib/auth/dal";
import { getItem, listLocations } from "@/lib/pantry/queries";

export const metadata: Metadata = { title: "Edit item" };

// TODO (UX): plain working starter.
export default async function EditItemPage({
  params,
}: PageProps<"/pantry/item/[id]">) {
  await requireParent();
  const { id } = await params;
  const [item, locations] = await Promise.all([getItem(id), listLocations()]);
  if (!item) notFound();

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link
        href={`/pantry/${item.location_id}`}
        className="text-sm text-muted-foreground"
      >
        ← Back
      </Link>
      <h1 className="text-2xl font-semibold">Edit item</h1>
      <ItemForm
        locations={locations}
        locationId={item.location_id}
        item={item}
      />
      <form action={deleteItem} className="border-t pt-4">
        <input type="hidden" name="id" value={item.id} />
        <input type="hidden" name="locationId" value={item.location_id} />
        <Button type="submit" variant="outline">
          Delete this item
        </Button>
      </form>
    </main>
  );
}
