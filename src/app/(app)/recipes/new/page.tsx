import type { Metadata } from "next";
import Link from "next/link";

import { RecipeForm } from "@/app/(app)/recipes/recipe-form";
import { requireParent } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "New recipe" };

// TODO (UX): plain working starter.
export default async function NewRecipePage() {
  await requireParent();

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/recipes" className="text-sm text-muted-foreground">
        ← Recipes
      </Link>
      <h1 className="text-2xl font-semibold">New recipe</h1>
      <RecipeForm />
    </main>
  );
}
