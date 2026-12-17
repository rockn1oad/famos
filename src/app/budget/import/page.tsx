import type { Metadata } from "next";
import Link from "next/link";

import { ImportForm } from "@/app/budget/import/form";
import { requireParent } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Bank import" };

// TODO (UX): plain working starter.
export default async function ImportPage() {
  await requireParent();
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/budget" className="text-sm text-muted-foreground">
        ← Budget
      </Link>
      <header>
        <h1 className="text-2xl font-semibold">Bank import</h1>
        <p className="text-sm text-muted-foreground">
          Nothing is saved until you check the preview and import.
        </p>
      </header>
      <ImportForm />
    </main>
  );
}
