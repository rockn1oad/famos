import type { Metadata } from "next";
import Link from "next/link";

import { JobForm, JobSteps } from "@/app/(app)/money/forms";
import { requireProfile } from "@/lib/auth/dal";
import { dollars } from "@/lib/pocket/rules";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Bonus jobs" };

// TODO (UX): plain working starter.
export default async function JobsPage() {
  const me = await requireProfile();
  const parent = me.role === "parent";
  const supabase = await createClient();
  const [people, jobs] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, name:display_name, role")
      .order("display_name"),
    // Row security already limits a kid to their own and the open ones.
    supabase
      .from("bonus_jobs")
      .select("*")
      .order("active", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);
  if (people.error || jobs.error) {
    throw new Error((people.error ?? jobs.error)!.message);
  }
  const kids = people.data.filter((p) => p.role === "kid");
  const name = (id: string | null) =>
    people.data.find((p) => p.id === id)?.name;

  const steps = (status: string) => {
    if (status === "open") {
      return parent ? [] : [{ step: "claim", label: "I'll do it" }];
    }
    if (status === "claimed") {
      return [
        { step: "finish", label: parent ? "Mark done" : "I've done it" },
        ...(parent ? [{ step: "reopen", label: "Put back up" }] : []),
      ];
    }
    if (status === "waiting") {
      return parent
        ? [
            { step: "pay", label: "Pay" },
            { step: "return", label: "Send back" },
          ]
        : [];
    }
    return parent ? [{ step: "reopen", label: "Put back up" }] : [];
  };
  const STATUS: Record<string, string> = {
    open: "Up for grabs",
    claimed: "Claimed",
    waiting: "Waiting for a parent",
    paid: "Paid",
  };

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/money" className="text-sm text-muted-foreground">
        ← Pocket money
      </Link>
      <h1 className="text-2xl font-semibold">Bonus jobs</h1>

      {parent && (
        <details>
          <summary className="font-medium">Add a job</summary>
          <JobForm kids={kids} />
        </details>
      )}

      {jobs.data.length === 0 && <p>No jobs right now.</p>}
      <ul className="divide-y">
        {jobs.data.map((j) => (
          <li key={j.id} className="flex flex-col gap-2 py-3">
            <p>
              {j.icon} {j.name} · <strong>{dollars(j.pay)}</strong>
              {j.time_estimate && ` · ${j.time_estimate}`}
            </p>
            <p className="text-sm text-muted-foreground">
              {j.active ? STATUS[j.status] : "Archived"}
              {parent && j.claimed_by && ` · ${name(j.claimed_by)}`}
              {parent && j.visible_to && ` · only for ${name(j.visible_to)}`}
              {j.parent_note && ` · "${j.parent_note}"`}
            </p>
            {j.active && steps(j.status).length > 0 && (
              <JobSteps job={j.id} steps={steps(j.status)} />
            )}
            {parent && (
              <details>
                <summary className="text-sm">Edit</summary>
                <JobForm job={j} kids={kids} />
              </details>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
