import type { Metadata } from "next";
import Link from "next/link";

import { matchBill, setBillPaid } from "@/app/budget/actions";
import { AmountForm, BillForm } from "@/app/budget/forms";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireParent } from "@/lib/auth/dal";
import { addDays, formatDay, today } from "@/lib/dates";
import { CHECK_WINDOW_DAYS, checkBills } from "@/lib/money/billCheck";
import { isPaid } from "@/lib/money/plan";
import { money } from "@/lib/prices/price";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Bills" };

// TODO (UX): plain working starter.
export default async function BillsPage() {
  await requireParent();
  const supabase = await createClient();
  const now = today();
  const since = addDays(now, -CHECK_WINDOW_DAYS);
  const [bills, funds, history, logged, unreviewed] = await Promise.all([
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
    supabase
      .from("finance_log")
      .select("date:log_date, name, amount")
      .gte("log_date", since),
    supabase
      .from("finance_pending")
      .select("date:log_date, name:description, amount")
      .eq("status", "pending")
      .gte("log_date", since),
  ]);
  const error =
    bills.error ??
    funds.error ??
    history.error ??
    logged.error ??
    unreviewed.error;
  if (error) throw new Error(error.message);

  // History is oldest first, so the last change for each bill wins.
  const changed = new Map(
    history.data!.flatMap((h) =>
      h.effective_date ? [[h.bill_id!, h.effective_date] as const] : [],
    ),
  );
  const checks = checkBills(
    bills.data!,
    [...logged.data!, ...unreviewed.data!],
    changed,
    now,
  ).filter((c) => c.status !== "ok");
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

      {checks.length > 0 && (
        <section className="flex flex-col gap-2 rounded-md border p-4">
          <h2 className="font-medium">Compared with the bank</h2>
          <ul className="divide-y text-sm">
            {checks.map((c) => {
              const b = bills.data!.find((x) => x.id === c.bill_id)!;
              return (
                <li
                  key={c.bill_id}
                  className="flex items-center justify-between gap-2 py-2"
                >
                  <span>
                    <span className="font-medium">{b.name}</span>:{" "}
                    {c.status === "not_seen" &&
                      `nothing charged in ${CHECK_WINDOW_DAYS} days.`}
                    {c.status === "snoozed" &&
                      `${c.note ?? "Paused"} (not checked until ${formatDay(c.until)}).`}
                    {c.status === "new_price" &&
                      `new price ${money(b.monthly)} entered; the bank last took ${money(c.last_amount)}.`}
                    {(c.status === "higher" || c.status === "lower") &&
                      `budget ${money(b.monthly)} a month, the bank took ${money(c.last_amount)} on ${formatDay(c.last_date)}${c.biweekly ? " (every 2 weeks)" : ""}.`}
                  </span>
                  {(c.status === "higher" || c.status === "lower") && (
                    <form action={matchBill}>
                      <input type="hidden" name="kind" value="bill" />
                      <input type="hidden" name="id" value={b.id} />
                      <input
                        type="hidden"
                        name="amount"
                        value={c.monthly_actual}
                      />
                      <input
                        type="hidden"
                        name="effective"
                        value={c.last_date}
                      />
                      <input
                        type="hidden"
                        name="note"
                        value="Matched to what the bank charged"
                      />
                      <Button type="submit" size="sm" variant="outline">
                        Use {money(c.monthly_actual)}
                      </Button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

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
