import type { Metadata } from "next";
import Link from "next/link";

import { BudgetForm, TargetsForm } from "@/app/budget/forms";
import { requireParent } from "@/lib/auth/dal";
import { formatDay, today } from "@/lib/dates";
import { cycleBounds } from "@/lib/money/plan";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Grocery budget" };

// TODO (UX): plain working starter. Spending against it comes with the
// spending log (part 2).
export default async function GroceryBudgetPage() {
  await requireParent();
  const supabase = await createClient();
  const [settings, categories] = await Promise.all([
    supabase.from("budget_settings").select("*").maybeSingle(),
    supabase.from("budget_categories").select("*").order("sort_order"),
  ]);
  const error = settings.error ?? categories.error;
  if (error) throw new Error(error.message);

  const now = today();
  const values = settings.data ?? {
    amount: 500,
    goal: 100,
    cycle: "2 weeks",
    anchor_date: now,
  };
  const cycle = cycleBounds(values.anchor_date, values.cycle, now);
  const targets = categories.data!.reduce((a, c) => a + c.target_pct, 0);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/budget" className="text-sm text-muted-foreground">
        ← Budget
      </Link>
      <header>
        <h1 className="text-2xl font-semibold">Grocery budget</h1>
        <p className="text-sm text-muted-foreground">
          This cycle: {formatDay(cycle.start)} to {formatDay(cycle.end)}
        </p>
      </header>

      <BudgetForm settings={values} />

      <section className="flex flex-col gap-3">
        <h2 className="font-medium">
          Category targets ({Math.round(targets * 100) / 100}% in total)
        </h2>
        <TargetsForm categories={categories.data!} />
      </section>
    </main>
  );
}
