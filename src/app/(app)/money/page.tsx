import type { Metadata } from "next";
import Link from "next/link";

import { MoneyForm } from "@/app/(app)/money/forms";
import { requireProfile } from "@/lib/auth/dal";
import { dateOf, formatDay } from "@/lib/dates";
import { dollars, nextInterest, sum } from "@/lib/pocket/rules";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Pocket money" };

// TODO (UX): plain working starter.
export default async function MoneyPage() {
  const me = await requireProfile();
  const parent = me.role === "parent";
  const supabase = await createClient();
  let query = supabase
    .from("profiles")
    .select("id, name:display_name")
    .order("display_name");
  // Parents see each kid; a kid sees their own.
  query = parent ? query.eq("role", "kid") : query.eq("id", me.id);
  const people = await query;
  if (people.error) throw new Error(people.error.message);

  const cards = await Promise.all(
    people.data.map(async (p) => {
      // Interest that has come due is posted before anything is shown.
      const posted = await supabase.rpc("apply_savings_interest", {
        person: p.id,
      });
      const newest = (table: "allowance_entries" | "savings_entries") =>
        supabase
          .from(table)
          .select("id, amount, source, reason, created_at")
          .eq("profile_id", p.id)
          .order("created_at", { ascending: false });
      const [spending, savings, account] = await Promise.all([
        newest("allowance_entries"),
        newest("savings_entries"),
        supabase
          .from("savings_accounts")
          .select("*")
          .eq("profile_id", p.id)
          .maybeSingle(),
      ]);
      const error =
        posted.error ?? spending.error ?? savings.error ?? account.error;
      if (error) throw new Error(error.message);
      return {
        ...p,
        spending: spending.data!,
        savings: savings.data!,
        account: account.data,
      };
    }),
  );

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-6">
      <Link href="/" className="text-sm text-muted-foreground">
        ← Home
      </Link>
      <h1 className="text-2xl font-semibold">Pocket money</h1>
      <Link href="/money/jobs" className="underline">
        Bonus jobs
      </Link>

      {cards.map((c) => {
        const saved = sum(c.savings);
        const a = c.account;
        const next =
          a &&
          nextInterest(saved, a.annual_rate, a.interest_from, a.months_posted);
        return (
          <section key={c.id} className="flex flex-col gap-2">
            {parent && <h2 className="font-medium">{c.name}</h2>}
            <p>
              Spending: <strong>{dollars(sum(c.spending))}</strong> · Savings:{" "}
              <strong>{dollars(saved)}</strong>
            </p>
            {next && next.amount > 0 && (
              <p className="text-sm text-muted-foreground">
                {dollars(next.amount)} interest on {formatDay(next.date)} (
                {a.annual_rate}% a year)
              </p>
            )}
            <MoneyForm person={c.id} parent={parent} />
            {[
              { title: "Spending history", entries: c.spending },
              { title: "Savings history", entries: c.savings },
            ].map((h) => (
              <details key={h.title}>
                <summary className="text-sm">{h.title}</summary>
                <ul className="divide-y text-sm">
                  {h.entries.map((e) => (
                    <li key={e.id} className="flex justify-between gap-2 py-1">
                      <span>
                        {formatDay(dateOf(e.created_at))} ·{" "}
                        {e.reason ?? e.source}
                      </span>
                      <span>{dollars(e.amount)}</span>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </section>
        );
      })}
    </main>
  );
}
