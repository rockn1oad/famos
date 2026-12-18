import type { Metadata } from "next";
import Link from "next/link";

import { deleteWatchItem, deleteWatchLink } from "@/app/(app)/prices/actions";
import { WatchItemForm, WatchLinkForm } from "@/app/(app)/prices/forms";
import { Button } from "@/components/ui/button";
import { requireParent } from "@/lib/auth/dal";
import { fetchPrices } from "@/lib/prices/fetch";
import { money, priceFinder } from "@/lib/prices/price";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Watch list" };

// TODO (UX): plain working starter.
export default async function WatchPage() {
  await requireParent();
  const supabase = await createClient();
  const [items, links, entries] = await Promise.all([
    supabase
      .from("price_watch_items")
      .select(
        "id, item_name, usual_quantity, notes, price_watch_links(id, label, url, sort_order)",
      )
      .order("item_name"),
    supabase.from("price_links").select("name, price_name"),
    fetchPrices(supabase),
  ]);
  if (items.error) throw items.error;
  if (links.error) throw links.error;
  const find = priceFinder(entries, links.data);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/prices" className="text-sm text-muted-foreground">
        ← Price book
      </Link>
      <h1 className="text-2xl font-semibold">Watch list</h1>

      {items.data.map((item) => {
        const last = find(item.item_name);
        return (
          <section key={item.id} className="flex flex-col gap-2 border-b pb-4">
            <div className="flex items-start gap-2">
              <div className="flex-1">
                <h2 className="font-medium">
                  {item.item_name}
                  {item.usual_quantity && ` × ${item.usual_quantity}`}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {[
                    item.notes,
                    last && `last ${money(last.price)} at ${last.store}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <form action={deleteWatchItem}>
                <input type="hidden" name="id" value={item.id} />
                <Button type="submit" variant="ghost" size="sm">
                  Remove
                </Button>
              </form>
            </div>
            <ul className="text-sm">
              {[...item.price_watch_links]
                .sort((a, b) => a.sort_order - b.sort_order)
                .map((link) => (
                  <li key={link.id} className="flex items-center gap-2">
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 underline"
                    >
                      {link.label || new URL(link.url).hostname}
                    </a>
                    <form action={deleteWatchLink}>
                      <input type="hidden" name="id" value={link.id} />
                      <Button
                        type="submit"
                        variant="ghost"
                        size="sm"
                        aria-label="Remove link"
                      >
                        ✕
                      </Button>
                    </form>
                  </li>
                ))}
            </ul>
            <WatchLinkForm itemId={item.id} />
          </section>
        );
      })}

      <WatchItemForm />
    </main>
  );
}
