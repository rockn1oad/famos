import type { Metadata } from "next";
import Link from "next/link";

import { TickForm } from "@/app/(app)/goals/forms";
import { requireProfile } from "@/lib/auth/dal";
import { formatDay, today } from "@/lib/dates";
import { dollars, scheduledOn, tickableDays, TIMES } from "@/lib/pocket/rules";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Daily goals" };

// TODO (UX): plain working starter.
export default async function GoalsPage({
  searchParams,
}: {
  searchParams: Promise<{ person?: string; day?: string }>;
}) {
  const me = await requireProfile();
  const params = await searchParams;
  const supabase = await createClient();
  const people = await supabase
    .from("profiles")
    .select("id, name:display_name, role")
    .order("role", { ascending: false })
    .order("display_name");
  if (people.error) throw new Error(people.error.message);

  const person =
    (me.role === "parent" && people.data.find((p) => p.id === params.person)) ||
    people.data.find((p) => p.id === me.id)!;
  const days = tickableDays(today());
  const day = days.includes(params.day ?? "") ? params.day! : days[0];

  const [goals, done] = await Promise.all([
    supabase
      .from("goals")
      .select("*")
      .eq("profile_id", person.id)
      .eq("active", true)
      .order("sort_order")
      .order("created_at"),
    supabase
      .from("goal_completions")
      .select("goal_id, minutes")
      .eq("profile_id", person.id)
      .eq("done_on", day),
  ]);
  if (goals.error || done.error) {
    throw new Error((goals.error ?? done.error)!.message);
  }

  const list = goals.data
    .filter((g) => scheduledOn(g.days, day))
    .map((g) => {
      const c = done.data.find((c) => c.goal_id === g.id);
      const minutes = c?.minutes ?? 0;
      return {
        ...g,
        minutes,
        done: g.target_minutes != null ? minutes >= g.target_minutes : !!c,
      };
    });
  const link = (p: string, d: string) => `/goals?person=${p}&day=${d}`;

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/" className="text-sm text-muted-foreground">
        ← Home
      </Link>
      <h1 className="text-2xl font-semibold">Daily goals</h1>

      {me.role === "parent" && (
        <nav className="flex flex-wrap gap-3 text-sm">
          {people.data.map((p) => (
            <Link
              key={p.id}
              href={link(p.id, day)}
              className={p.id === person.id ? "font-semibold" : "underline"}
            >
              {p.name}
            </Link>
          ))}
          <Link href="/goals/manage" className="ml-auto underline">
            Edit goals
          </Link>
        </nav>
      )}
      <nav className="flex flex-wrap gap-3 text-sm">
        {days.map((d, i) => (
          <Link
            key={d}
            href={link(person.id, d)}
            className={d === day ? "font-semibold" : "underline"}
          >
            {i === 0 ? "Today" : formatDay(d)}
          </Link>
        ))}
      </nav>

      <p>
        {list.filter((g) => g.done).length} of {list.length} done
      </p>
      {TIMES.map((time) => {
        const group = list.filter((g) => g.time_of_day === time.key);
        if (!group.length) return null;
        return (
          <section key={time.label}>
            <h2 className="font-medium">{time.label}</h2>
            <div className="divide-y">
              {group.map((g) => (
                <TickForm
                  key={`${g.id}-${day}`}
                  goal={g.id}
                  day={day}
                  done={g.done}
                  minutes={g.minutes}
                  target={g.target_minutes}
                  label={[
                    g.icon,
                    g.title,
                    g.time_label && `· ${g.time_label}`,
                    g.pay != null && `· ${dollars(g.pay)}`,
                  ]
                    .filter(Boolean)
                    .join(" ")}
                />
              ))}
            </div>
          </section>
        );
      })}
    </main>
  );
}
