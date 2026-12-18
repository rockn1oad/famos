import type { Metadata } from "next";
import Link from "next/link";

import { AddLocation, LocationRow } from "@/app/(app)/pantry/location-forms";
import { requireParent } from "@/lib/auth/dal";
import { listLocations } from "@/lib/pantry/queries";

export const metadata: Metadata = { title: "Pantry places" };

// TODO (UX): plain working starter.
export default async function PantryPlacesPage() {
  await requireParent();
  const locations = await listLocations();

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/pantry" className="text-sm text-muted-foreground">
        ← Pantry
      </Link>
      <h1 className="text-2xl font-semibold">Places</h1>
      <ul className="flex flex-col gap-4">
        {locations.map((l) => (
          <LocationRow key={l.id} location={l} />
        ))}
      </ul>
      <section className="border-t pt-4">
        <AddLocation />
      </section>
    </main>
  );
}
