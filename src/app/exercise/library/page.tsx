import type { Metadata } from "next";
import Link from "next/link";

import {
  ExerciseForm,
  RedeemForm,
  SettingForm,
} from "@/app/exercise/library/forms";
import { requireParent } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Exercises and screen time" };

// TODO (UX): plain working starter.
export default async function LibraryPage() {
  await requireParent();
  const supabase = await createClient();
  const [people, categories, exercises, assignments, settings, screen] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("id, name:display_name, role")
        .order("role", { ascending: false })
        .order("display_name"),
      supabase.from("exercise_categories").select("*").order("sort_order"),
      supabase
        .from("exercises")
        .select("*")
        .order("active", { ascending: false })
        .order("name"),
      supabase.from("exercise_assignments").select("*"),
      supabase.from("exercise_settings").select("*"),
      supabase.from("screen_time").select("*"),
    ]);
  const error =
    people.error ??
    categories.error ??
    exercises.error ??
    assignments.error ??
    settings.error ??
    screen.error;
  if (error) throw new Error(error.message);
  const kids = people.data!.filter((p) => p.role === "kid");

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/exercise" className="text-sm text-muted-foreground">
        ← Exercise
      </Link>
      <h1 className="text-2xl font-semibold">Exercises and screen time</h1>

      <section className="flex flex-col gap-2">
        <h2 className="font-medium">Screen minutes</h2>
        {kids.map((kid) => (
          <div key={kid.id}>
            <p>
              {kid.name}:{" "}
              {screen.data!.find((s) => s.profile_id === kid.id)?.minutes ?? 0}
            </p>
            <RedeemForm person={kid} />
          </div>
        ))}
      </section>

      <details>
        <summary className="font-medium">Add an exercise</summary>
        <ExerciseForm people={people.data!} categories={categories.data!} />
      </details>

      <ul className="divide-y">
        {exercises.data!.map((e) => (
          <li key={e.id} className="py-2">
            <details>
              <summary>
                {e.icon} {e.name}
                {!e.active && " (archived)"}
              </summary>
              <ExerciseForm
                exercise={e}
                assigned={assignments
                  .data!.filter((a) => a.exercise_id === e.id)
                  .map((a) => a.profile_id)}
                people={people.data!}
                categories={categories.data!}
              />
              <div className="flex flex-col gap-2 pt-4">
                <h3 className="text-sm font-medium">
                  Own minutes and next goal (empty = default)
                </h3>
                {kids.map((kid) => {
                  const own = settings.data!.find(
                    (s) => s.exercise_id === e.id && s.profile_id === kid.id,
                  );
                  return (
                    <SettingForm
                      key={kid.id}
                      exercise={e.id}
                      person={kid}
                      minutes={own?.minutes ?? null}
                      target={own?.target ?? null}
                    />
                  );
                })}
              </div>
            </details>
          </li>
        ))}
      </ul>
    </main>
  );
}
