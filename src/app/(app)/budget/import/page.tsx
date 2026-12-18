import type { Metadata } from "next";

import { BudgetHeader, Page } from "@/components/budget-header";

import { ImportForm } from "@/app/(app)/budget/import/form";
import { requireParent } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Bank import" };

// TODO (UX): plain working starter.
export default async function ImportPage() {
  await requireParent();
  return (
    <Page>
      <BudgetHeader active="import" />
      <header>
        <h2 className="text-xl font-bold">Bank import</h2>
        <p className="text-sm text-muted-foreground">
          Nothing is saved until you check the preview and import.
        </p>
      </header>
      <ImportForm />
    </Page>
  );
}
