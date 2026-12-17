import type { Metadata } from "next";
import Link from "next/link";

import { requireProfile } from "@/lib/auth/dal";
import { dateOf, daysBetween, today } from "@/lib/dates";
import { perishables } from "@/lib/pantry/queries";

export const metadata: Metadata = { title: "Use it up" };

// TODO (UX): plain working starter. There are no expiry dates: freshness is
// days since anyone last touched the item, so it's only as current as the
// last time someone checked the shelf.
export default async function UseItUpPage() {
  await requireProfile();
  const items = await perishables();
  const now = today();

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/pantry" className="text-sm text-muted-foreground">
        ← Pantry
      </Link>
      <h1 className="text-2xl font-semibold">Use it up</h1>
      <p className="text-sm text-muted-foreground">
        Things that go off quickly, longest-sitting first. Days are counted from
        the last time the item was updated.
      </p>

      {items.length === 0 ? (
        <p className="text-muted-foreground">
          Nothing is marked as going off quickly. Edit an item and tick
          &ldquo;Goes off quickly&rdquo; to see it here.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item) => {
            const days = daysBetween(dateOf(item.updated_at), now);
            return (
              <li key={item.id} className="text-sm">
                <span className="font-medium">{item.name}</span>
                {item.quantity && ` (${item.quantity})`}
                <span className="text-muted-foreground">
                  {" "}
                  · {item.location?.icon} {item.location?.label} ·{" "}
                  {days === 0 ? "today" : `${days} day${days === 1 ? "" : "s"}`}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
