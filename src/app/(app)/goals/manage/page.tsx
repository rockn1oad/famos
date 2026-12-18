import type { Metadata } from "next";
import Link from "next/link";

import { GoalForm } from "@/app/(app)/goals/forms";
import { requireParent } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Edit goals" };

// TODO (UX): plain working starter.
export default async function ManageGoalsPage() {
  await requireParent();
  const supabase = await createClient();
  const [people, goals] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, name:display_name, role")
      .order("role", { ascending: false })
      .order("display_name"),
    supabase
      .from("goals")
      .select("*")
      .order("active", { ascending: false })
      .order("sort_order")
      .order("created_at"),
  ]);
  if (people.error || goals.error) {
    throw new Error((people.error ?? goals.error)!.message);
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/goals" className="text-sm text-muted-foreground">
        ← Daily goals
      </Link>
      <h1 className="text-2xl font-semibold">Edit goals</h1>

      <details>
        <summary className="font-medium">Add a goal</summary>
        <GoalForm people={people.data} />
      </details>

      {people.data.map((p) => (
        <section key={p.id}>
          <h2 className="font-medium">{p.name}</h2>
          <ul className="divide-y">
            {goals.data
              .filter((g) => g.profile_id === p.id)
              .map((g) => (
                <li key={g.id} className="py-2">
                  <details>
                    <summary>
                      {g.icon} {g.title}
                      {!g.active && " (archived)"}
                    </summary>
                    <GoalForm goal={g} />
                  </details>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
