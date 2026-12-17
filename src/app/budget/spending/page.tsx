import type { Metadata } from "next";
import Link from "next/link";

import { deleteEntry, settle } from "@/app/budget/spending/actions";
import { EntryForm } from "@/app/budget/spending/forms";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireParent } from "@/lib/auth/dal";
import { formatDay, today } from "@/lib/dates";
import {
  LOG_CATEGORIES,
  LOG_CATEGORY_KEYS,
  type LogCategory,
} from "@/lib/money/categories";
import { money } from "@/lib/prices/price";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Spending" };

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** "2026-12" moved by whole months. */
function addMonths(month: string, by: number) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}

const monthName = (month: string) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "UTC",
    month: "short",
    year: "numeric",
  }).format(new Date(`${month}-01T00:00:00Z`));

const sum = (rows: { amount: number }[]) =>
  Math.round(rows.reduce((a, r) => a + r.amount, 0) * 100) / 100;

// TODO (UX): plain working starter.
export default async function SpendingPage({
  searchParams,
}: PageProps<"/budget/spending">) {
  await requireParent();
  const params = await searchParams;
  const now = today();
  const month =
    typeof params.month === "string" && MONTH.test(params.month)
      ? params.month
      : now.slice(0, 7);
  const category = LOG_CATEGORY_KEYS.find((k) => k === params.category);

  const supabase = await createClient();
  const newestFirst = () =>
    supabase
      .from("finance_log")
      .select("*")
      .order("log_date", { ascending: false })
      .order("created_at", { ascending: false });
  // One query per month, so no total is cut off at the API's row limit.
  const months = [5, 4, 3, 2, 1, 0].map((back) =>
    addMonths(now.slice(0, 7), -back),
  );
  const inMonth = <Q extends ReturnType<typeof newestFirst>>(
    query: Q,
    m: string,
  ) => query.gte("log_date", `${m}-01`).lt("log_date", `${addMonths(m, 1)}-01`);

  const [waiting, shown, ...recent] = await Promise.all([
    newestFirst().eq("settled", false),
    inMonth(newestFirst(), month),
    ...months.map((m) => inMonth(newestFirst(), m)),
  ]);
  const error =
    waiting.error ?? shown.error ?? recent.find((r) => r.error)?.error;
  if (error) throw new Error(error.message);

  const entries = shown.data!.filter(
    (e) => !category || e.category === category,
  );
  const label = (key: string) =>
    LOG_CATEGORIES[key as LogCategory]?.label ?? key;
  const href = (m: string, c?: string) =>
    `/budget/spending?month=${m}${c ? `&category=${c}` : ""}`;

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/budget" className="text-sm text-muted-foreground">
        ← Budget
      </Link>
      <h1 className="text-2xl font-semibold">Spending</h1>

      <details>
        <summary className="font-medium">Add an expense</summary>
        <EntryForm today={now} />
      </details>

      {waiting.data!.length > 0 && (
        <section className="flex flex-col gap-2 rounded-md border p-4">
          <h2 className="font-medium">
            Waiting on the credit card: {money(sum(waiting.data!))}
          </h2>
          <ul className="divide-y">
            {waiting.data!.map((e) => (
              <li
                key={e.id}
                className="flex items-center justify-between gap-2 py-2"
              >
                <span>
                  {e.name} · {money(e.amount)}
                  <span className="block text-sm text-muted-foreground">
                    {formatDay(e.log_date)} · {label(e.category)}
                  </span>
                </span>
                <form action={settle}>
                  <input type="hidden" name="id" value={e.id} />
                  <Button type="submit" size="sm" variant="outline">
                    Settle
                  </Button>
                </form>
              </li>
            ))}
          </ul>
          <details>
            <summary className="text-sm">I just paid the card</summary>
            <form action={settle} className="pt-2">
              <Button type="submit" size="sm">
                Settle all {waiting.data!.length}
              </Button>
            </form>
          </details>
        </section>
      )}

      <section>
        <h2 className="font-medium">By month</h2>
        <ul className="divide-y">
          {months.map((m, i) => (
            <li key={m} className="flex justify-between gap-2 py-1">
              <Link href={href(m)} className="underline">
                {monthName(m)}
              </Link>
              <span className="tabular-nums">
                {money(sum(recent[i].data!))}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <Link href={href(addMonths(month, -1), category)}>← Earlier</Link>
          <h2 className="font-medium">
            {monthName(month)}: {money(sum(entries))}
          </h2>
          <Link href={href(addMonths(month, 1), category)}>Later →</Link>
        </div>
        <form action="/budget/spending" className="flex gap-2">
          <input type="hidden" name="month" value={month} />
          <select
            key={category ?? ""}
            name="category"
            defaultValue={category ?? ""}
            aria-label="Category"
            className="h-9 flex-1 rounded-md border bg-transparent px-3 text-sm"
          >
            <option value="">All categories</option>
            {LOG_CATEGORY_KEYS.map((k) => (
              <option key={k} value={k}>
                {LOG_CATEGORIES[k].label}
              </option>
            ))}
          </select>
          <Button type="submit" variant="outline">
            Show
          </Button>
        </form>

        {entries.length === 0 && (
          <p className="text-sm text-muted-foreground">Nothing logged.</p>
        )}
        <ul className="divide-y">
          {entries.map((e) => (
            <li key={e.id} className="py-2">
              <details>
                <summary>
                  {e.icon} {e.name} · {money(e.amount)}{" "}
                  {!e.settled && <Badge variant="secondary">On card</Badge>}
                  <span className="block text-sm text-muted-foreground">
                    {formatDay(e.log_date)} · {label(e.category)}
                    {e.note && ` · ${e.note}`}
                  </span>
                </summary>
                <EntryForm entry={e} today={now} />
                <details>
                  <summary className="text-sm text-destructive">Delete</summary>
                  <form action={deleteEntry} className="pt-2">
                    <input type="hidden" name="id" value={e.id} />
                    <Button type="submit" size="sm" variant="destructive">
                      Yes, delete it
                    </Button>
                  </form>
                </details>
              </details>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
