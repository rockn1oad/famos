import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { deleteLink, deletePrice } from "@/app/(app)/prices/actions";
import { LinkForm, PriceForm } from "@/app/(app)/prices/forms";
import { Button } from "@/components/ui/button";
import { requireParent } from "@/lib/auth/dal";
import { formatDay, today } from "@/lib/dates";
import { fetchPrices } from "@/lib/prices/fetch";
import { byItem, dealInfo, money, nameKey } from "@/lib/prices/price";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Price history" };

// TODO (UX): plain working starter.
export default async function PriceItemPage({
  searchParams,
}: PageProps<"/prices/item">) {
  await requireParent();
  const { name } = await searchParams;
  if (typeof name !== "string") notFound();

  const supabase = await createClient();
  const [entries, links] = await Promise.all([
    fetchPrices(supabase),
    supabase.from("price_links").select("id, name, price_name").order("name"),
  ]);
  if (links.error) throw links.error;
  const history = byItem(entries).get(nameKey(name));
  if (!history) notFound();
  const title = history[0].item_name;
  const names = links.data.filter(
    (l) => nameKey(l.price_name) === nameKey(title),
  );

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/prices" className="text-sm text-muted-foreground">
        ← Price book
      </Link>
      <h1 className="text-2xl font-semibold">{title}</h1>

      <ul className="flex flex-col divide-y">
        {history.map((entry) => {
          const deal = dealInfo(entry, history);
          return (
            <li key={entry.id} className="flex items-center gap-2 py-2">
              <span className="flex-1">
                <span className="font-medium">{money(entry.price)}</span> ·{" "}
                {entry.store} · {formatDay(entry.noted_on)}
                <span className="block text-xs text-muted-foreground">
                  {[
                    entry.size,
                    deal.label !== "each" &&
                      `${money(deal.value)} ${deal.label}`,
                    entry.on_sale && "sale",
                    entry.price_only && "seen, not bought",
                    deal.percentBelow !== null &&
                      `${deal.percentBelow}% below usual`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              <form action={deletePrice}>
                <input type="hidden" name="id" value={entry.id} />
                <Button
                  type="submit"
                  variant="ghost"
                  size="sm"
                  aria-label={`Delete the ${money(entry.price)} price`}
                >
                  ✕
                </Button>
              </form>
            </li>
          );
        })}
      </ul>

      <section className="border-t pt-4">
        <h2 className="mb-3 font-semibold">New price</h2>
        <PriceForm
          today={today()}
          stores={[...new Set(entries.map((e) => e.store))].sort()}
          itemName={title}
        />
      </section>

      <section className="flex flex-col gap-2 border-t pt-4">
        {names.map((link) => (
          <form
            key={link.id}
            action={deleteLink}
            className="flex items-center gap-2 text-sm"
          >
            <input type="hidden" name="id" value={link.id} />
            <span className="flex-1">{link.name}</span>
            <Button type="submit" variant="ghost" size="sm">
              Unlink
            </Button>
          </form>
        ))}
        <LinkForm priceName={title} />
      </section>
    </main>
  );
}
