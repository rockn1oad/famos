import type { Metadata } from "next";
import Link from "next/link";

import { DoneForm, JobForm } from "@/app/(app)/maintenance/forms";
import { requireParent } from "@/lib/auth/dal";
import { formatDay, today } from "@/lib/dates";
import { dueLabel, dueStatus } from "@/lib/home/maintenance";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Home maintenance" };

// TODO (UX): plain working starter.
export default async function MaintenancePage() {
  await requireParent();
  const supabase = await createClient();
  const [people, jobs] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, name:display_name")
      .order("role", { ascending: false })
      .order("display_name"),
    // Soonest first; jobs with no date go last.
    supabase
      .from("maintenance_jobs")
      .select("*")
      .order("active", { ascending: false })
      .order("next_due", { nullsFirst: false })
      .order("name"),
  ]);
  if (people.error || jobs.error) {
    throw new Error((people.error ?? jobs.error)!.message);
  }
  const now = today();
  const categories = [
    ...new Set(jobs.data.flatMap((j) => (j.category ? [j.category] : []))),
  ].sort();

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/" className="text-sm text-muted-foreground">
        ← Home
      </Link>
      <h1 className="text-2xl font-semibold">Home maintenance</h1>

      <details>
        <summary className="font-medium">Add a job</summary>
        <JobForm people={people.data} categories={categories} />
      </details>

      <ul className="divide-y">
        {jobs.data.map((j) => {
          const due = dueStatus(j.next_due, now);
          const who = people.data.find((p) => p.id === j.assigned_to)?.name;
          return (
            <li key={j.id} className="flex flex-col gap-2 py-3">
              <p>
                {j.icon} {j.name}
                {!j.active && " (archived)"}
              </p>
              <p
                className={`text-sm ${due.status === "overdue" ? "text-destructive" : "text-muted-foreground"}`}
              >
                {[
                  due.days !== null && dueLabel(due.days),
                  j.last_done && `last ${formatDay(j.last_done)}`,
                  j.frequency_days && `every ${j.frequency_days} days`,
                  j.category,
                  who,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {j.active && <DoneForm id={j.id} name={j.name} today={now} />}
              <details>
                <summary className="text-sm">
                  {j.notes ? "Notes and edit" : "Edit"}
                </summary>
                {j.notes && (
                  <p className="pt-2 text-sm whitespace-pre-wrap">{j.notes}</p>
                )}
                <JobForm job={j} people={people.data} categories={categories} />
              </details>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
