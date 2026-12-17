import type { Metadata } from "next";
import Link from "next/link";

import { deleteItem, setItemPaid } from "@/app/budget/funds/actions";
import { BalanceForm, ItemForm } from "@/app/budget/funds/forms";
import { Button } from "@/components/ui/button";
import { requireParent } from "@/lib/auth/dal";
import { formatDay, today } from "@/lib/dates";
import {
  dueSoon,
  isItemPaid,
  monthsToGoal,
  onDay,
  projectFund,
} from "@/lib/money/funds";
import { money } from "@/lib/prices/price";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Funds" };

/** With the year, since due dates can be a year or more away. */
const day = (date: string) => `${formatDay(date)}, ${date.slice(0, 4)}`;

// TODO (UX): plain working starter.
export default async function FundsPage() {
  await requireParent();
  const supabase = await createClient();
  const [funds, items, inflows, payments] = await Promise.all([
    supabase.from("finance_funds").select("*").order("sort_order"),
    supabase.from("finance_fund_items").select("*").order("sort_order"),
    supabase.from("finance_fund_inflows").select("*").order("sort_order"),
    supabase
      .from("finance_fund_item_payments")
      .select("id, item_id, amount, paid_on")
      .order("paid_on", { ascending: false }),
  ]);
  const error = funds.error ?? items.error ?? inflows.error ?? payments.error;
  if (error) throw new Error(error.message);

  const now = today();
  const sinking = funds.data!.filter((f) => !f.account_only);
  const accounts = funds.data!.filter((f) => f.account_only);
  const monthly = funds.data!.reduce((a, f) => a + f.monthly, 0);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/budget" className="text-sm text-muted-foreground">
        ← Budget
      </Link>
      <header>
        <h1 className="text-2xl font-semibold">Funds</h1>
        <p className="text-sm text-muted-foreground">
          {money(monthly)} set aside a month
        </p>
      </header>

      {accounts.map((f) => (
        <section key={f.id} className="rounded-md border p-4">
          <h2 className="font-medium">
            {f.icon} {f.name}: {money(f.saved)}
          </h2>
          <details>
            <summary className="text-sm">Update balance</summary>
            <BalanceForm fund={f} />
          </details>
        </section>
      ))}

      {sinking.map((f) => {
        const mine = items.data!.filter((i) => i.fund_id === f.id);
        const deposits = inflows.data!.filter((i) => i.fund_id === f.id);
        const projection = projectFund(f.saved, mine, deposits, now);
        const soon = projection ? null : dueSoon(f.saved, mine, now);
        const months = f.goal ? monthsToGoal(f.saved, f.goal, f.monthly) : null;
        // Soonest first; items with no date at the end.
        const open = mine
          .filter((i) => !isItemPaid(i, now))
          .sort((a, b) =>
            (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"),
          );
        const paid = mine.filter((i) => isItemPaid(i, now));
        const target = f.goal ?? mine.reduce((a, i) => a + i.amount, 0);

        return (
          <section key={f.id} className="flex flex-col gap-2 border-t pt-4">
            <h2 className="font-medium">
              {f.icon} {f.name}
            </h2>
            <p className="text-sm text-muted-foreground">
              {money(f.saved)}
              {target > 0 && ` of ${money(target)}`} · {money(f.monthly)} a
              month
              {f.sub && ` · ${f.sub}`}
            </p>
            {f.goal !== null && (
              <p className="text-sm">
                {months === 0
                  ? "Goal reached."
                  : months === null
                    ? "Nothing set aside each month yet."
                    : `About ${months} month${months === 1 ? "" : "s"} to the goal.`}
              </p>
            )}
            {projection && (
              <p
                className={`text-sm ${projection.negativeDate ? "text-destructive" : ""}`}
              >
                {projection.negativeDate
                  ? `Projected short ${money(projection.shortfall)}, starting ${day(projection.negativeDate)}.`
                  : "On track: deposits keep up with what's due."}
              </p>
            )}
            {soon && (
              <p
                className={`text-sm ${soon.short > 0 ? "text-destructive" : ""}`}
              >
                {soon.count} due this month or next: {money(soon.total)} (
                {soon.short > 0 ? `short ${money(soon.short)}` : "covered"})
              </p>
            )}
            <details>
              <summary className="text-sm">Update balance</summary>
              <BalanceForm fund={f} />
            </details>

            <ul className="divide-y">
              {[...open, ...paid].map((i) => {
                const done = isItemPaid(i, now);
                const at =
                  !done && i.due_date && projection
                    ? onDay(
                        f.saved,
                        projection.steps,
                        i.due_date < now ? now : i.due_date,
                      )
                    : null;
                const before = payments.data!.filter((p) => p.item_id === i.id);
                return (
                  <li key={i.id} className="flex flex-col gap-1 py-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p>
                          {i.name} · {money(i.amount)}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {done && "Paid. "}
                          {i.due_date
                            ? `${done ? "Next due" : i.due_date < now ? "Overdue since" : "Due"} ${day(i.due_date)}`
                            : i.when_label}
                          {at &&
                            ` · ${money(at.before)} in the fund by then, ${
                              at.after >= 0
                                ? `${money(at.after)} left`
                                : `short ${money(-at.after)}`
                            }`}
                        </p>
                      </div>
                      <form action={setItemPaid}>
                        <input type="hidden" name="id" value={i.id} />
                        <input
                          type="hidden"
                          name="paid"
                          value={String(!done)}
                        />
                        <Button
                          type="submit"
                          size="sm"
                          variant={done ? "secondary" : "outline"}
                        >
                          {done ? "Undo" : "Mark paid"}
                        </Button>
                      </form>
                    </div>
                    <details>
                      <summary className="text-sm">Edit</summary>
                      <ItemForm
                        key={`${i.id}-${i.due_date}`}
                        fundId={f.id}
                        item={i}
                      />
                      {before.length > 0 && (
                        <p className="text-sm text-muted-foreground">
                          Paid before:{" "}
                          {before
                            .map(
                              (p) => `${money(p.amount)} on ${day(p.paid_on)}`,
                            )
                            .join(", ")}
                        </p>
                      )}
                      <details>
                        <summary className="text-sm text-destructive">
                          Delete
                        </summary>
                        <form action={deleteItem} className="pt-2">
                          <input type="hidden" name="id" value={i.id} />
                          <Button type="submit" size="sm" variant="destructive">
                            Yes, delete it
                          </Button>
                        </form>
                      </details>
                    </details>
                  </li>
                );
              })}
            </ul>
            <details>
              <summary className="text-sm font-medium">Add an item</summary>
              <ItemForm fundId={f.id} />
            </details>

            {deposits.map((d) => (
              <p key={d.id} className="text-sm text-muted-foreground">
                Expected: {d.source_name} {money(d.amount)},{" "}
                {d.frequency === "once"
                  ? `once around ${day(d.anchor_date)}`
                  : `${d.frequency} from ${day(d.anchor_date)}`}
              </p>
            ))}
            {f.note && (
              <p className="text-sm text-muted-foreground">{f.note}</p>
            )}
          </section>
        );
      })}
    </main>
  );
}
