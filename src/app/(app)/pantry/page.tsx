import type { Metadata } from "next";
import Link from "next/link";

import { AddItemButton } from "@/app/(app)/pantry/add-item-button";
import { PantryBrowser } from "@/app/(app)/pantry/pantry-browser";
import { MealsHeader, Page } from "@/components/meals-header";
import { Button } from "@/components/ui/button";
import { requireProfile } from "@/lib/auth/dal";
import { latestPrices, pantryBrowse } from "@/lib/pantry/queries";

export const metadata: Metadata = { title: "Pantry" };

export default async function PantryPage({
  searchParams,
}: PageProps<"/pantry">) {
  const me = await requireProfile();
  const { place } = await searchParams;
  const [places, prices] = await Promise.all([
    pantryBrowse(),
    me.role === "parent" ? latestPrices() : Promise.resolve({}),
  ]);
  const initial = places.find((p) => p.id === place)?.id ?? places[0]?.id ?? "";

  return (
    <Page wide>
      <MealsHeader active="pantry" role={me.role}>
        <Button asChild variant="secondary" size="sm">
          <Link href="/pantry/use-it-up">Use it up</Link>
        </Button>
        {me.role === "parent" && places.length > 0 && (
          <AddItemButton
            locations={places.map(({ id, label }) => ({ id, label }))}
            locationId={initial}
          />
        )}
        {me.role === "parent" && (
          <Button asChild variant="secondary" size="sm">
            <Link href="/pantry/locations">Manage places</Link>
          </Button>
        )}
      </MealsHeader>

      {places.length === 0 ? (
        <p className="text-muted-foreground">No places yet.</p>
      ) : (
        <PantryBrowser
          places={places}
          initial={initial}
          isParent={me.role === "parent"}
          prices={prices}
        />
      )}
    </Page>
  );
}
