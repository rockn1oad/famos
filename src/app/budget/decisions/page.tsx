import type { Metadata } from "next";
import Link from "next/link";

import { buy, dropDecision, setSource } from "@/app/budget/decisions/actions";
import { DecisionForm } from "@/app/budget/decisions/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireParent } from "@/lib/auth/dal";
import { money } from "@/lib/prices/price";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "To decide" };

const SELECT = "h-9 flex-1 rounded-md border bg-transparent px-3 text-sm";

// TODO (UX): plain working starter.
export default async function DecisionsPage() {
  await requireParent();
  const supabase = await createClient();
  const [decisions, funds] = await Promise.all([
    supabase.from("finance_decisions").select("*").order("sort_order"),
    supabase
      .from("finance_funds")
      .select("key, name, saved, account_only")
      .order("sort_order"),
  ]);
  const error = decisions.error ?? funds.error;
  if (error) throw new Error(error.message);

  const sources = [
    { key: "bills_checking", name: "Bills checking", saved: null },
    ...funds.data!.filter((f) => !f.account_only),
  ];

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/budget" className="text-sm text-muted-foreground">
        ← Budget
      </Link>
      <h1 className="text-2xl font-semibold">To decide</h1>

      <details>
        <summary className="font-medium">Add something</summary>
        <DecisionForm />
      </details>

      {decisions.data!.length === 0 && (
        <p className="text-sm text-muted-foreground">Nothing waiting.</p>
      )}
      <ul className="divide-y">
        {decisions.data!.map((d) => (
          <li key={d.id} className="flex flex-col gap-2 py-3">
            <p className="font-medium">
              {d.name}
              {d.estimated_cost !== null && ` · ${money(d.estimated_cost)}`}
            </p>
            {d.note && (
              <p className="text-sm text-muted-foreground">{d.note}</p>
            )}
            <form action={setSource} className="flex gap-2">
              <input type="hidden" name="id" value={d.id} />
              <select
                key={d.funding_source ?? ""}
                name="funding_source"
                aria-label={`Paid from, for ${d.name}`}
                defaultValue={d.funding_source ?? ""}
                className={SELECT}
              >
                <option value="">Undecided</option>
                {sources.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.name}
                    {s.saved !== null && ` (${money(s.saved)})`}
                  </option>
                ))}
              </select>
              <Button type="submit" size="sm" variant="outline">
                Save
              </Button>
            </form>
            <details>
              <summary className="text-sm">Bought it</summary>
              <form action={buy} className="flex flex-col gap-2 pt-2">
                <input type="hidden" name="id" value={d.id} />
                <Input
                  name="cost"
                  type="number"
                  step="0.01"
                  min="0.01"
                  inputMode="decimal"
                  aria-label={`What ${d.name} cost`}
                  placeholder="What it cost"
                  defaultValue={d.estimated_cost ?? ""}
                  required
                />
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="on_card" defaultChecked />
                  On the credit card
                </label>
                <Button type="submit" size="sm" className="self-start">
                  Log it
                </Button>
              </form>
            </details>
            <details>
              <summary className="text-sm text-destructive">Drop it</summary>
              <form action={dropDecision} className="pt-2">
                <input type="hidden" name="id" value={d.id} />
                <Button type="submit" size="sm" variant="destructive">
                  Yes, remove it
                </Button>
              </form>
            </details>
          </li>
        ))}
      </ul>
    </main>
  );
}
