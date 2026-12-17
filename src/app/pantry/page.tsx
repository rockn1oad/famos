import type { Metadata } from "next";
import Link from "next/link";

import { requireProfile } from "@/lib/auth/dal";
import { listLocations, restockList } from "@/lib/pantry/queries";
import { STATUS_DOTS } from "@/lib/pantry/status";

export const metadata: Metadata = { title: "Pantry" };

// TODO (UX): plain working starter.
export default async function PantryPage() {
  const me = await requireProfile();
  const [locations, restock] = await Promise.all([
    listLocations(),
    restockList(),
  ]);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/" className="text-sm text-muted-foreground">
        ← Home
      </Link>
      <h1 className="text-2xl font-semibold">Pantry</h1>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Needs restocking</h2>
        {restock.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Everything is in stock.
          </p>
        ) : (
          <ul className="text-sm">
            {restock.map((item) => (
              <li key={item.id}>
                {STATUS_DOTS[item.status as keyof typeof STATUS_DOTS]}{" "}
                <Link
                  href={`/pantry/item/${item.id}`}
                  className={me.role === "parent" ? "underline" : undefined}
                >
                  {item.name}
                </Link>
                {item.quantity && ` (${item.quantity})`}
                <span className="text-muted-foreground">
                  {" "}
                  · {item.location?.label}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Where things are</h2>
        <ul className="grid grid-cols-2 gap-3">
          {locations.map((l) => (
            <li key={l.id}>
              <Link
                href={`/pantry/${l.id}`}
                className="flex h-full flex-col gap-1 rounded-xl border bg-card p-3"
              >
                <span className="font-medium">
                  {l.icon} {l.label}
                </span>
                <span className="text-sm text-muted-foreground">
                  {l.total} item{l.total === 1 ? "" : "s"}
                  {l.low > 0 && ` · ${l.low} low`}
                  {l.out > 0 && ` · ${l.out} out`}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <nav className="flex gap-4 text-sm underline">
        <Link href="/pantry/use-it-up">Use it up</Link>
        {me.role === "parent" && (
          <Link href="/pantry/locations">Manage places</Link>
        )}
      </nav>
    </main>
  );
}
