import type { Metadata } from "next";
import Link from "next/link";

import { planNext } from "@/app/(app)/meals/actions";
import { MealsHeader, Page } from "@/components/meals-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requireParent } from "@/lib/auth/dal";
import { recipePhotos, suggestionData } from "@/lib/meals/queries";
import { cookable, feedsFamily } from "@/lib/meals/suggest";

export const metadata: Metadata = { title: "Cook from pantry" };

export default async function FromPantryPage() {
  const me = await requireParent();
  const { recipes, pantry, people } = await suggestionData();
  // Dinners that make enough for everyone.
  const dinners = recipes.filter(
    (r) => r.meal_types.includes("dinner") && feedsFamily(r, people.length),
  );
  const ranked = cookable(dinners, pantry).slice(0, 24);
  const photos = await recipePhotos(ranked.map((r) => r.recipe.image_path));
  const noList = dinners.filter((r) => !r.ingredients.length).length;

  return (
    <Page>
      <MealsHeader active="plan" role={me.role}>
        <Button asChild variant="secondary" size="sm">
          <Link href="/meals">Back to the plan</Link>
        </Button>
      </MealsHeader>

      <div>
        <h2 className="text-xl font-bold">Cook from the pantry</h2>
        <p className="text-sm text-muted-foreground">
          Dinners that feed all {people.length} of you, the ones with the most
          already in the house first.
          {noList > 0 &&
            ` ${noList} dinners have no ingredient list, so they can't be checked.`}
        </p>
      </div>

      {ranked.length === 0 ? (
        <p className="text-muted-foreground">
          Nothing in the pantry matches a recipe yet.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {ranked.map(({ recipe, have, total, missing }) => (
            <li key={recipe.id}>
              <Card className="h-full gap-2 p-3 shadow-none">
                <Link
                  href={`/recipes/${recipe.id}`}
                  className="flex flex-col gap-2"
                >
                  <span className="flex aspect-4/3 items-center justify-center overflow-hidden rounded-lg bg-muted text-5xl">
                    {photos.get(recipe.image_path ?? "") ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={photos.get(recipe.image_path!)}
                        alt=""
                        className="size-full object-cover"
                      />
                    ) : (
                      recipe.icon
                    )}
                  </span>
                  <span className="leading-snug font-semibold">
                    {recipe.name}
                  </span>
                </Link>
                <p
                  className={`text-sm font-medium ${missing.length ? "text-muted-foreground" : "text-good"}`}
                >
                  {missing.length
                    ? `Have ${have} of ${total}`
                    : "Have everything"}
                </p>
                {missing.length > 0 && (
                  <p className="line-clamp-3 text-xs text-muted-foreground">
                    Missing: {missing.join(", ")}
                  </p>
                )}
                <form action={planNext} className="mt-auto pt-1">
                  <input type="hidden" name="recipeId" value={recipe.id} />
                  <input type="hidden" name="slot" value="dinner" />
                  <Button
                    type="submit"
                    size="sm"
                    variant="secondary"
                    className="w-full"
                    aria-label={`Plan ${recipe.name} for the next free dinner`}
                  >
                    + Dinner
                  </Button>
                </form>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
