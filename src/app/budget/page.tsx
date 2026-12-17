import type { Metadata } from "next";
import Link from "next/link";

import { AmountForm } from "@/app/budget/forms";
import { Button } from "@/components/ui/button";
import { requireParent } from "@/lib/auth/dal";
import { today } from "@/lib/dates";
import { monthlyPay, monthlyPlan } from "@/lib/money/plan";
import { money } from "@/lib/prices/price";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Budget" };

// TODO (UX): plain working starter.
export default async function BudgetPage() {
  await requireParent();
  const supabase = await createClient();
  const [incomes, bills, funds, waiting] = await Promise.all([
    supabase.from("finance_incomes").select("*").order("sort_order"),
    supabase.from("finance_bills").select("type, monthly"),
    supabase.from("finance_funds").select("monthly"),
    supabase.from("finance_log").select("amount").eq("settled", false),
  ]);
  const error = incomes.error ?? bills.error ?? funds.error ?? waiting.error;
  if (error) throw new Error(error.message);

  const plan = monthlyPlan(incomes.data!, bills.data!, funds.data!);
  const rows = [
    ["Take-home", plan.income],
    ["Home and loans", plan.fixed],
    ["Living (variable)", plan.variable],
    ["Savings and emergency", plan.savings],
    ["Sinking funds", plan.setAside],
    [plan.left >= 0 ? "Unassigned" : "Over by", Math.abs(plan.left)],
  ] as const;

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/" className="text-sm text-muted-foreground">
        ← Home
      </Link>
      <header className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold">Budget</h1>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm">
            <Link href="/budget/spending">Spending</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/budget/bills">Bills</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/budget/groceries">Grocery budget</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/budget/funds">Funds</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/budget/decisions">To decide</Link>
          </Button>
        </div>
      </header>

      {waiting.data!.length > 0 && (
        <Link href="/budget/spending" className="underline">
          {money(waiting.data!.reduce((a, w) => a + w.amount, 0))} waiting on
          the credit card
        </Link>
      )}

      <section>
        <h2 className="font-medium">A month</h2>
        <dl className="divide-y">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-2 py-2">
              <dt>{label}</dt>
              <dd className="tabular-nums">{money(value)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h2 className="font-medium">Income</h2>
        <ul className="divide-y">
          {incomes.data!.map((i) => (
            <li key={i.id} className="py-3">
              <details>
                <summary>
                  {i.name}: {money(i.biweekly)} every two weeks (
                  {money(monthlyPay(i.biweekly))} a month)
                </summary>
                <AmountForm
                  kind="income"
                  id={i.id}
                  current={i.biweekly}
                  today={today()}
                />
              </details>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
