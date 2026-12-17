import type { Metadata } from "next";
import Link from "next/link";

import { confirmTransfer } from "@/app/budget/payday/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireParent } from "@/lib/auth/dal";
import { addDays, today } from "@/lib/dates";
import { allRows } from "@/lib/money/bank";
import { paydayPlan } from "@/lib/money/payday";
import { money } from "@/lib/prices/price";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Payday plan" };

function Line({ label, amount }: { label: React.ReactNode; amount: number }) {
  return (
    <li className="flex items-center justify-between gap-2 py-1">
      <span className="flex flex-wrap items-center gap-2">{label}</span>
      <span className="tabular-nums">{money(amount)}</span>
    </li>
  );
}

// TODO (UX): plain working starter.
export default async function PaydayPage() {
  await requireParent();
  const supabase = await createClient();
  const since = addDays(today(), -45);
  const [incomes, bills, funds, inflows, moves] = await Promise.all([
    supabase.from("finance_incomes").select("*").order("sort_order"),
    supabase.from("finance_bills").select("*").order("sort_order"),
    supabase.from("finance_funds").select("*").order("sort_order"),
    supabase.from("finance_fund_inflows").select("*").order("sort_order"),
    allRows((from, to) =>
      supabase
        .from("finance_ws_moves")
        .select("fund_key, amount, description")
        .gt("amount", 0)
        .gte("move_date", since)
        .order("move_date", { ascending: false })
        .order("move_key")
        .range(from, to),
    ),
  ]);
  const error = incomes.error ?? bills.error ?? funds.error ?? inflows.error;
  if (error) throw new Error(error.message);
  const plan = paydayPlan(
    incomes.data!,
    bills.data!,
    funds.data!,
    inflows.data!,
    moves,
  );

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/budget" className="text-sm text-muted-foreground">
        ← Budget
      </Link>
      <header>
        <h1 className="text-2xl font-semibold">Payday plan</h1>
        <p className="text-sm text-muted-foreground">
          Every two weeks, {money(plan.payTotal)} in. “Set up” means the
          transfer wasn’t in the Wealthsimple files of the last 45 days.
        </p>
      </header>

      {plan.people.map((p) => (
        <section key={p.income.id}>
          <h2 className="font-medium">
            {p.income.name}: {money(p.income.biweekly)}
          </h2>
          <ul>
            {p.toChecking > 0.01 && (
              <Line
                amount={p.toChecking}
                label={
                  <>
                    To chequing
                    {p.runningWith ? (
                      <Badge variant="secondary">
                        Running
                        {p.runningWith.length > 0 &&
                          ` (${money(p.lastSent!)} incl. ${p.runningWith.join(", ")})`}
                      </Badge>
                    ) : (
                      p.lastSent !== null && (
                        <Badge variant="destructive">
                          Now {money(p.lastSent)}
                        </Badge>
                      )
                    )}
                  </>
                }
              />
            )}
            {p.direct.map((d, i) => (
              <Line
                key={`${d.fund.id}-${i}`}
                amount={d.perPay}
                label={
                  <>
                    To {d.fund.name}
                    <Badge variant={d.seen ? "secondary" : "outline"}>
                      {d.seen ? "Running" : "Set up"}
                    </Badge>
                  </>
                }
              />
            ))}
            {p.ownBills.map((b) => (
              <Line key={b.id} amount={b.perPay} label={`Pays ${b.name}`} />
            ))}
            {p.keeps > 0 && (
              <Line amount={p.keeps} label="Keeps for spending" />
            )}
          </ul>
        </section>
      ))}

      <section>
        <h2 className="font-medium">
          From chequing each payday ({money(plan.intoChecking)} in)
        </h2>
        <ul className="divide-y">
          {plan.transfers.map((t) => (
            <Line
              key={t.fund.id}
              amount={t.perPay}
              label={
                <>
                  {t.fund.icon} {t.fund.name}
                  <Badge
                    variant={t.running || t.confirmed ? "secondary" : "outline"}
                  >
                    {t.running
                      ? "Running"
                      : t.confirmed
                        ? "Marked set up"
                        : "Set up"}
                  </Badge>
                  {!t.running && (
                    <form action={confirmTransfer}>
                      <input type="hidden" name="id" value={t.fund.id} />
                      <input
                        type="hidden"
                        name="amount"
                        value={t.confirmed ? "" : t.perPay}
                      />
                      <Button type="submit" size="sm" variant="ghost">
                        {t.confirmed ? "Undo" : "I set this up"}
                      </Button>
                    </form>
                  )}
                </>
              }
            />
          ))}
          <Line
            amount={plan.billsFromChecking}
            label="Stays in chequing for bills"
          />
          <Line
            amount={Math.abs(plan.left)}
            label={
              plan.left >= 0 ? (
                "Unassigned, stays in chequing"
              ) : (
                <span className="text-destructive">
                  Chequing comes up short
                </span>
              )
            }
          />
        </ul>
      </section>
    </main>
  );
}
