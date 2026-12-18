import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { RecipeForm } from "@/app/(app)/recipes/recipe-form";
import { requireParent } from "@/lib/auth/dal";
import { getRecipe } from "@/lib/recipes/queries";

export const metadata: Metadata = { title: "Edit recipe" };

// TODO (UX): plain working starter.
export default async function EditRecipePage({
  params,
}: PageProps<"/recipes/[id]/edit">) {
  await requireParent();
  const { id } = await params;
  const recipe = await getRecipe(id);
  if (!recipe) notFound();

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link
        href={`/recipes/${recipe.id}`}
        className="text-sm text-muted-foreground"
      >
        ← {recipe.name}
      </Link>
      <h1 className="text-2xl font-semibold">Edit recipe</h1>
      <RecipeForm recipe={recipe} />
    </main>
  );
}
