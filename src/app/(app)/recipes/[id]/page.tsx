import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { setArchived, setFavorite } from "@/app/(app)/recipes/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireProfile } from "@/lib/auth/dal";
import { getRecipe } from "@/lib/recipes/queries";

export const metadata: Metadata = { title: "Recipe" };

// TODO (UX): plain working starter.
export default async function RecipePage({
  params,
  searchParams,
}: PageProps<"/recipes/[id]">) {
  const me = await requireProfile();
  const { id } = await params;
  const recipe = await getRecipe(id);
  if (!recipe) notFound();
  const photoFailed = (await searchParams).photo === "failed";

  const isFavorite = recipe.favoritedBy.some((f) => f.profileId === me.id);
  const others = recipe.favoritedBy.filter((f) => f.profileId !== me.id);

  const facts = [
    `${recipe.servings} servings`,
    recipe.prep_time_minutes != null && `${recipe.prep_time_minutes} min prep`,
    recipe.calories_per_serving != null &&
      `${Math.round(recipe.calories_per_serving)} cal / serving`,
    recipe.protein_g != null && `${Math.round(recipe.protein_g)} g protein`,
    recipe.price_per_serving != null &&
      `$${recipe.price_per_serving.toFixed(2)} / serving`,
  ].filter(Boolean);

  // Keep ingredients in order, starting a new block when the section changes.
  const sections: {
    title: string | null;
    items: typeof recipe.ingredients;
  }[] = [];
  for (const ingredient of recipe.ingredients) {
    const last = sections.at(-1);
    if (last && last.title === ingredient.section) last.items.push(ingredient);
    else sections.push({ title: ingredient.section, items: [ingredient] });
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/recipes" className="text-sm text-muted-foreground">
        ← Recipes
      </Link>

      {photoFailed && (
        <p role="alert" className="text-sm text-destructive">
          The recipe was saved, but the photo wasn&apos;t. Edit it to try again.
        </p>
      )}
      {recipe.archived_at && (
        <p className="text-sm text-muted-foreground">
          This recipe is archived.
        </p>
      )}

      {recipe.photoUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={recipe.photoUrl}
          alt={recipe.name}
          className="aspect-4/3 w-full rounded-xl object-cover"
        />
      )}

      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">
          {recipe.icon} {recipe.name}
        </h1>
        <p className="text-sm text-muted-foreground">{facts.join(" · ")}</p>
        <div className="flex flex-wrap gap-1">
          {[...recipe.meal_types, ...recipe.tags].map((tag) => (
            <Badge key={tag} variant="secondary">
              {tag}
            </Badge>
          ))}
        </div>
        <form action={setFavorite}>
          <input type="hidden" name="recipeId" value={recipe.id} />
          <input type="hidden" name="favorite" value={String(!isFavorite)} />
          <Button type="submit" variant={isFavorite ? "default" : "outline"}>
            {isFavorite ? "♥ Favourite" : "♡ Add to favourites"}
          </Button>
        </form>
        {others.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Also a favourite of {others.map((f) => f.name).join(", ")}
          </p>
        )}
      </header>

      {recipe.substitutions.length > 0 && (
        <section>
          <h2 className="font-semibold">Substitutions</h2>
          <ul className="text-sm">
            {recipe.substitutions.map((s) => (
              <li key={s.id}>
                {s.name}:{" "}
                {s.substitute && (
                  <Link
                    href={`/recipes/${s.substitute.id}`}
                    className="underline"
                  >
                    {s.substitute.name}
                  </Link>
                )}{" "}
                {s.note}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Ingredients</h2>
        {recipe.ingredients.length === 0 && (
          <p className="text-sm text-muted-foreground">None listed.</p>
        )}
        {sections.map((section) => (
          <div key={section.items[0].id}>
            {section.title && (
              <h3 className="text-sm font-medium">{section.title}</h3>
            )}
            <ul className="list-disc pl-5">
              {section.items.map((i) => (
                <li key={i.id}>
                  {i.quantity} {i.name}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      {recipe.addons.length > 0 && (
        <section>
          <h2 className="font-semibold">Extras</h2>
          <ul className="list-disc pl-5">
            {recipe.addons.map((a) => (
              <li key={a.id}>
                {a.name}
                {a.choice_group && ` (${a.choice_group})`}
                {a.calories_per_serving != null &&
                  `, ${Math.round(a.calories_per_serving)} cal`}
              </li>
            ))}
          </ul>
        </section>
      )}

      {recipe.instructions && (
        <section>
          <h2 className="font-semibold">Instructions</h2>
          <p className="whitespace-pre-wrap">{recipe.instructions}</p>
        </section>
      )}

      {recipe.source_url?.startsWith("http") && (
        <a
          href={recipe.source_url}
          target="_blank"
          rel="noreferrer"
          className="text-sm underline"
        >
          Original recipe
        </a>
      )}

      {me.role === "parent" && (
        <div className="flex gap-2 border-t pt-4">
          <Button asChild variant="outline">
            <Link href={`/recipes/${recipe.id}/edit`}>Edit</Link>
          </Button>
          <form action={setArchived}>
            <input type="hidden" name="recipeId" value={recipe.id} />
            <input
              type="hidden"
              name="archived"
              value={String(!recipe.archived_at)}
            />
            <Button type="submit" variant="outline">
              {recipe.archived_at ? "Restore" : "Archive"}
            </Button>
          </form>
        </div>
      )}
    </main>
  );
}
