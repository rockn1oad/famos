import type { Metadata } from "next";
import Link from "next/link";

import { RecipeForm } from "@/app/(app)/recipes/recipe-form";
import { requireParent } from "@/lib/auth/dal";
import { Page } from "@/components/page";

export const metadata: Metadata = { title: "New recipe" };

// TODO (UX): plain working starter.
export default async function NewRecipePage() {
  await requireParent();

  return (
    <Page>
      <Link href="/recipes" className="text-sm text-muted-foreground">
        ← Recipes
      </Link>
      <h1 className="text-2xl font-semibold">New recipe</h1>
      <RecipeForm />
    </Page>
  );
}
