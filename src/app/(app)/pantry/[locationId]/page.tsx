import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { addToGroceryList, cycleStatus } from "@/app/(app)/pantry/actions";
import { ItemForm } from "@/app/(app)/pantry/item-form";
import { Button } from "@/components/ui/button";
import { requireProfile } from "@/lib/auth/dal";
import { getLocation, listLocations } from "@/lib/pantry/queries";
import { STATUS_DOTS, STATUS_LABELS, type Status } from "@/lib/pantry/status";

export const metadata: Metadata = { title: "Pantry" };

// TODO (UX): plain working starter. Tap a dot to move it along:
// in stock -> low -> out -> in stock.
export default async function LocationPage({
  params,
}: PageProps<"/pantry/[locationId]">) {
  const me = await requireProfile();
  const { locationId } = await params;
  const location = await getLocation(locationId);
  if (!location) notFound();
  const isParent = me.role === "parent";
  const locations = isParent ? await listLocations() : [];

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/pantry" className="text-sm text-muted-foreground">
        ← Pantry
      </Link>
      <h1 className="text-2xl font-semibold">
        {location.icon} {location.label}
      </h1>

      {location.items.length === 0 ? (
        <p className="text-muted-foreground">Nothing stored here yet.</p>
      ) : (
        <ul className="flex flex-col divide-y">
          {location.items.map((item) => {
            const status = item.status as Status;
            return (
              <li key={item.id} className="flex items-center gap-2 py-2">
                {isParent ? (
                  <form action={cycleStatus}>
                    <input type="hidden" name="id" value={item.id} />
                    <input type="hidden" name="from" value={status} />
                    <Button
                      type="submit"
                      variant="ghost"
                      size="sm"
                      aria-label={`${item.name}: ${STATUS_LABELS[status]}. Tap to change.`}
                    >
                      {STATUS_DOTS[status]}
                    </Button>
                  </form>
                ) : (
                  <span
                    role="img"
                    aria-label={STATUS_LABELS[status]}
                    className="px-3"
                  >
                    {STATUS_DOTS[status]}
                  </span>
                )}
                <span className="flex-1">
                  {isParent ? (
                    <Link
                      href={`/pantry/item/${item.id}`}
                      className="underline"
                    >
                      {item.name}
                    </Link>
                  ) : (
                    item.name
                  )}
                  {item.quantity && (
                    <span className="text-muted-foreground">
                      {" "}
                      · {item.quantity}
                    </span>
                  )}
                </span>
                {isParent &&
                  (item.grocery_items.some((g) => !g.checked) ? (
                    <span className="text-xs text-muted-foreground">
                      On the list
                    </span>
                  ) : (
                    <form action={addToGroceryList}>
                      <input type="hidden" name="id" value={item.id} />
                      <Button
                        type="submit"
                        variant="ghost"
                        size="sm"
                        aria-label={`Add ${item.name} to the grocery list`}
                      >
                        🛒
                      </Button>
                    </form>
                  ))}
              </li>
            );
          })}
        </ul>
      )}

      {isParent && (
        <section className="border-t pt-4">
          <ItemForm locations={locations} locationId={location.id} />
        </section>
      )}
    </main>
  );
}
