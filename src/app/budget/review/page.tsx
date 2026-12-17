import type { Metadata } from "next";
import Link from "next/link";

import { approveAll, dismissLine } from "@/app/budget/review/actions";
import { LineForm } from "@/app/budget/review/forms";
import { Button } from "@/components/ui/button";
import { requireParent } from "@/lib/auth/dal";
import { formatDay } from "@/lib/dates";
import { money } from "@/lib/prices/price";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "To review" };

// TODO (UX): plain working starter.
export default async function ReviewPage() {
  await requireParent();
  const supabase = await createClient();
  const { data, error, count } = await supabase
    .from("finance_pending")
    .select("*", { count: "exact" })
    .eq("status", "pending")
    .order("log_date", { ascending: false })
    .order("id")
    .limit(100);
  if (error) throw new Error(error.message);
  const sorted = data.filter((l) => l.category).length;

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/budget" className="text-sm text-muted-foreground">
        ← Budget
      </Link>
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">To review</h1>
        <p className="text-sm text-muted-foreground">
          {count
            ? `${count} bank ${count === 1 ? "line" : "lines"} to sort.`
            : "Nothing waiting."}
        </p>
        {sorted > 0 && (
          <form action={approveAll}>
            <Button type="submit" size="sm">
              Add all with a category
            </Button>
          </form>
        )}
      </header>
      <ul className="divide-y">
        {data.map((line) => (
          <li key={line.id} className="flex flex-col gap-2 py-3">
            <div className="flex justify-between gap-2 text-sm">
              <span className="text-muted-foreground">
                {formatDay(line.log_date)}
              </span>
              <span className="font-medium tabular-nums">
                {money(line.amount)}
              </span>
            </div>
            <LineForm line={line} />
            <form action={dismissLine}>
              <input type="hidden" name="id" value={line.id} />
              <Button type="submit" size="sm" variant="ghost">
                Not spending
              </Button>
            </form>
          </li>
        ))}
      </ul>
    </main>
  );
}
