import type { Metadata } from "next";
import Link from "next/link";

import { setBillPaid } from "@/app/budget/actions";
import { AmountForm, BillForm } from "@/app/budget/forms";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireParent } from "@/lib/auth/dal";
import { formatDay, today } from "@/lib/dates";
import { isPaid } from "@/lib/money/plan";
import { money } from "@/lib/prices/price";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Bills" };

// TODO (UX): plain working starter.
export default async function BillsPage() {
  await requireParent();
  const supabase = await createClient();
  const [bills, funds, history] = await Promise.all([
    supabase.from("finance_bills").select("*").order("sort_order"),
    supabase
      .from("finance_funds")
      .select("id, name, saved")
      .order("sort_order"),
    supabase
      .from("finance_amount_history")
      .select("id, bill_id, amount, effective_date, note")
      .not("bill_id", "is", null)
      .order("effective_date", { nullsFirst: true })
      .order("created_at"),
  ]);
  const error = bills.error ?? funds.error ?? history.error;
  if (error) throw new Error(error.message);

  const now = today();
  const total = bills.data!.reduce((a, b) => a + b.monthly, 0);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/budget" className="text-sm text-muted-foreground">
        ← Budget
      </Link>
      <header className="flex items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold">Bills</h1>
        <p>{money(total)} a month</p>
      </header>

      <details>
        <summary className="font-medium">Add a bill</summary>
        <BillForm funds={funds.data!} />
      </details>

      <ul className="divide-y">
        {bills.data!.map((b) => {
          const paid = isPaid(b.paid_on, now);
          const fund = funds.data!.find((f) => f.id === b.fund_id);
          const past = history.data!.filter((h) => h.bill_id === b.id);
          return (
            <li key={b.id} className="flex flex-col gap-2 py-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium">
                    {b.icon} {b.name}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {money(b.monthly)} · {b.type}
                    {b.due_day > 0 && ` · due day ${b.due_day}`}
                    {fund && ` · from ${fund.name} (${money(fund.saved)})`}
                  </p>
                </div>
                {b.due_day > 0 ? (
                  <form action={setBillPaid}>
                    <input type="hidden" name="id" value={b.id} />
                    <input type="hidden" name="paid" value={String(!paid)} />
                    <Button
                      type="submit"
                      size="sm"
                      variant={paid ? "secondary" : "outline"}
                    >
                      {paid ? "Paid ✓ (undo)" : "Mark paid"}
                    </Button>
                  </form>
                ) : (
                  <Badge variant="secondary">Tracked</Badge>
                )}
              </div>
              <details>
                <summary className="text-sm">Change amount and history</summary>
                <AmountForm
                  kind="bill"
                  id={b.id}
                  current={b.monthly}
                  today={now}
                />
                <ul className="text-sm text-muted-foreground">
                  {past.map((h) => (
                    <li key={h.id}>
                      {h.effective_date
                        ? formatDay(h.effective_date)
                        : "Before"}
                      : {money(h.amount)}
                      {h.note && ` (${h.note})`}
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
