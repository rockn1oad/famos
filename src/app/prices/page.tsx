import type { Metadata } from "next";
import Link from "next/link";

import { PriceForm } from "@/app/prices/forms";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireParent } from "@/lib/auth/dal";
import { formatDay, today } from "@/lib/dates";
import { fetchPrices } from "@/lib/prices/fetch";
import { byItem, dealInfo, money } from "@/lib/prices/price";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Price book" };

// TODO (UX): plain working starter.
export default async function PricesPage({
  searchParams,
}: PageProps<"/prices">) {
  await requireParent();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const entries = await fetchPrices(await createClient());
  const groups = [...byItem(entries)]
    .filter(([key]) => key.includes(q.toLowerCase()))
    .sort(([a], [b]) => a.localeCompare(b));
  const stores = [...new Set(entries.map((e) => e.store))].sort();

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/" className="text-sm text-muted-foreground">
        ← Home
      </Link>
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Price book</h1>
        <div className="flex gap-2">
          <Button asChild size="sm">
            <Link href="/prices/import">Import receipt</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/prices/watch">Watch list</Link>
          </Button>
        </div>
      </header>

      <details>
        <summary className="font-medium">Add a price</summary>
        <div className="pt-3">
          <PriceForm today={today()} stores={stores} />
        </div>
      </details>

      <form action="/prices" className="flex gap-2">
        <Input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Search items"
          aria-label="Search items"
        />
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>

      {groups.length === 0 && (
        <p className="text-muted-foreground">No prices found.</p>
      )}
      <ul className="flex flex-col divide-y">
        {groups.map(([key, history]) => {
          const latest = history[0];
          const deal = dealInfo(latest, history);
          return (
            <li key={key} className="py-2">
              <Link
                href={`/prices/item?name=${encodeURIComponent(latest.item_name)}`}
                className="flex items-baseline justify-between gap-3"
              >
                <span className="font-medium">{latest.item_name}</span>
                <span>{money(latest.price)}</span>
              </Link>
              <p className="text-xs text-muted-foreground">
                {latest.store} · {formatDay(latest.noted_on)}
                {deal.label !== "each" &&
                  ` · ${money(deal.value)} ${deal.label}`}
                {history.length > 1 && ` · ${history.length} prices`}
                {latest.on_sale && " · sale"}
              </p>
              {deal.percentBelow !== null && (
                <Badge variant="secondary">
                  Good deal: {deal.percentBelow}% below usual
                </Badge>
              )}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
