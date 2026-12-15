import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireProfile } from "@/lib/auth/dal";
import { listRecipes, MEAL_TYPES, type MealType } from "@/lib/recipes/queries";

export const metadata: Metadata = { title: "Recipes" };

// TODO (UX): plain working starter.
export default async function RecipesPage({
  searchParams,
}: PageProps<"/recipes">) {
  const me = await requireProfile();
  const params = await searchParams;
  const meal = MEAL_TYPES.find((m) => m === params.meal);
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const isParent = me.role === "parent";
  const archived = isParent && params.archived === "1";
  const recipes = await listRecipes({ meal, q, archived });

  const filterHref = (value?: MealType) => {
    const query = new URLSearchParams();
    if (value) query.set("meal", value);
    if (q) query.set("q", q);
    if (archived) query.set("archived", "1");
    const text = query.toString();
    return text ? `/recipes?${text}` : "/recipes";
  };

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 p-6">
      <Link href="/" className="text-sm text-muted-foreground">
        ← Home
      </Link>
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">
          {archived ? "Archived recipes" : "Recipes"}
        </h1>
        {isParent && (
          <Button asChild size="sm">
            <Link href="/recipes/new">New recipe</Link>
          </Button>
        )}
      </header>

      <form action="/recipes" className="flex gap-2">
        {meal && <input type="hidden" name="meal" value={meal} />}
        {archived && <input type="hidden" name="archived" value="1" />}
        <Input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Search recipes"
          aria-label="Search recipes"
        />
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>

      <nav className="flex flex-wrap gap-2" aria-label="Meal type">
        {[undefined, ...MEAL_TYPES].map((value) => (
          <Button
            key={value ?? "all"}
            asChild
            size="sm"
            variant={meal === value ? "default" : "outline"}
          >
            <Link href={filterHref(value)} className="capitalize">
              {value ?? "All"}
            </Link>
          </Button>
        ))}
      </nav>

      {recipes.length === 0 ? (
        <p className="text-muted-foreground">No recipes found.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {recipes.map((r) => (
            <li key={r.id}>
              <Link
                href={`/recipes/${r.id}`}
                className="flex h-full flex-col overflow-hidden rounded-xl border bg-card"
              >
                {r.photoUrl ? (
                  // Signed URLs change hourly, so next/image can't cache them.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={r.photoUrl}
                    alt=""
                    loading="lazy"
                    className="aspect-4/3 w-full object-cover"
                  />
                ) : (
                  <span className="flex aspect-4/3 items-center justify-center bg-muted text-4xl">
                    {r.icon}
                  </span>
                )}
                <span className="flex flex-col gap-1 p-3">
                  <span className="font-medium">
                    {r.name}
                    {r.recipe_favorites.some((f) => f.profile_id === me.id) &&
                      " ♥"}
                  </span>
                  {r.calories_per_serving != null && (
                    <span className="text-sm text-muted-foreground">
                      {Math.round(r.calories_per_serving)} cal / serving
                    </span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {isParent && (
        <Link
          href={archived ? "/recipes" : "/recipes?archived=1"}
          className="text-sm text-muted-foreground underline"
        >
          {archived ? "Back to all recipes" : "Archived recipes"}
        </Link>
      )}
    </main>
  );
}
