import type { Metadata } from "next";
import Link from "next/link";

import { setItemCategory } from "@/app/budget/actions";
import { BudgetForm, TargetsForm } from "@/app/budget/forms";
import { Button } from "@/components/ui/button";
import { requireParent } from "@/lib/auth/dal";
import { formatDay, today } from "@/lib/dates";
import { fetchPurchases } from "@/lib/money/purchases";
import {
  byCategory,
  cycleAt,
  cycleSpend,
  inRange,
  overpaid,
} from "@/lib/money/spend";
import { money } from "@/lib/prices/price";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Grocery budget" };

// TODO (UX): plain working starter.
export default async function GroceryBudgetPage({
  searchParams,
}: PageProps<"/budget/groceries">) {
  await requireParent();
  // How many cycles back to look; 0 is the current one.
  const back = Math.min(
    Math.max(Number.parseInt(String((await searchParams).back), 10) || 0, 0),
    26,
  );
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
  const at = (n: number) => cycleAt(values.anchor_date, values.cycle, now, n);
  const cycle = at(back);
  // Enough for the cycle shown and the last five.
  const purchases = await fetchPurchases(supabase, at(Math.max(back, 4)).start);
  const spend = cycleSpend(purchases, cycle, values, now);
  const sums = byCategory(
    spend.purchases,
    categories.data!.map((c) => c.key),
  );
  const uncategorized = [
    ...new Set(
      spend.purchases
        .filter((p) => !categories.data!.some((c) => c.key === p.category_key))
        .map((p) => p.item_name),
    ),
  ].sort();
  const over = overpaid(spend.purchases);
  const share = (amount: number) =>
    spend.spent > 0 ? Math.round((amount / spend.spent) * 100) : 0;
  const targets = categories.data!.reduce((a, c) => a + c.target_pct, 0);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/budget" className="text-sm text-muted-foreground">
        ← Budget
      </Link>
      <header>
        <h1 className="text-2xl font-semibold">Grocery budget</h1>
      </header>

      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 text-sm">
          <Link href={`/budget/groceries?back=${back + 1}`}>← Earlier</Link>
          <span>
            {formatDay(cycle.start)} to {formatDay(cycle.end)}
          </span>
          {back > 0 ? (
            <Link href={`/budget/groceries?back=${back - 1}`}>Later →</Link>
          ) : (
            <span />
          )}
        </div>
        <p className="text-2xl font-semibold">
          {money(spend.spent)} of {money(values.amount)}
        </p>
        <p>
          {spend.remaining >= 0
            ? `${money(spend.remaining)} left`
            : `${money(-spend.remaining)} over`}
          {back === 0 && `, ${spend.daysLeft} days to go`}
        </p>
        {back === 0 && (
          <p className="text-sm text-muted-foreground">
            At this pace: {money(spend.projected)}.{" "}
            {spend.shortfall > 0
              ? `${money(spend.shortfall)} short of the savings goal.`
              : "On track for the savings goal."}
          </p>
        )}
      </section>

      <section>
        <h2 className="font-medium">By category</h2>
        <ul className="divide-y">
          {categories.data!.map((c) => (
            <li key={c.id} className="flex justify-between gap-2 py-1">
              <span>
                {c.icon} {c.label}
              </span>
              <span className="tabular-nums">
                {money(sums.get(c.key) ?? 0)} · {share(sums.get(c.key) ?? 0)}%
                (target {c.target_pct}%)
              </span>
            </li>
          ))}
          {sums.has(null) && (
            <li className="flex justify-between gap-2 py-1">
              <span>❓ Uncategorized</span>
              <span className="tabular-nums">
                {money(sums.get(null)!)} · {share(sums.get(null)!)}%
              </span>
            </li>
          )}
        </ul>
        {uncategorized.length > 0 && (
          <details className="pt-2">
            <summary className="text-sm">
              Sort {uncategorized.length} uncategorized
            </summary>
            <ul className="divide-y">
              {uncategorized.map((name) => (
                <li key={name} className="py-2">
                  <form
                    action={setItemCategory}
                    className="flex items-center gap-2"
                  >
                    <input type="hidden" name="item_name" value={name} />
                    <span className="flex-1 text-sm">{name}</span>
                    <select
                      name="category_key"
                      aria-label={`Category for ${name}`}
                      className="h-9 rounded-md border bg-transparent px-2 text-sm"
                    >
                      <option value="">Pick one</option>
                      {categories.data!.map((c) => (
                        <option key={c.key} value={c.key}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <Button type="submit" size="sm" variant="outline">
                      Save
                    </Button>
                  </form>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      {over.length > 0 && (
        <section>
          <h2 className="font-medium">
            Paid above the best price:{" "}
            {money(over.reduce((a, p) => a + p.over, 0))}
          </h2>
          <ul className="divide-y text-sm">
            {over.slice(0, 5).map((p, i) => (
              <li key={i} className="flex justify-between gap-2 py-1">
                <span>
                  {p.item_name} at {p.store}
                </span>
                <span className="tabular-nums">+{money(p.over)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="font-medium">Last five cycles</h2>
        <ul className="divide-y text-sm">
          {[4, 3, 2, 1, 0].map((n) => {
            const range = at(n);
            const spent = inRange(purchases, range).reduce(
              (a, p) => a + p.price,
              0,
            );
            return (
              <li key={n} className="flex justify-between gap-2 py-1">
                <Link
                  href={`/budget/groceries?back=${n}`}
                  className="underline"
                >
                  {formatDay(range.start)}
                </Link>
                <span className="tabular-nums">
                  {money(spent)}
                  {spent > values.amount && " (over)"}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <details>
        <summary className="font-medium">
          What was bought ({spend.purchases.length})
        </summary>
        <ul className="divide-y text-sm">
          {spend.purchases.map((p, i) => (
            <li key={i} className="flex justify-between gap-2 py-1">
              <span>
                {p.item_name} · {p.store} · {formatDay(p.noted_on)}
              </span>
              <span className="tabular-nums">{money(p.price)}</span>
            </li>
          ))}
        </ul>
      </details>

      <h2 className="font-medium">Settings</h2>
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
