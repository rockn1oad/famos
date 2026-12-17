import type { Metadata } from "next";
import Link from "next/link";

import { PlanForm, StepForm, WorkoutForm } from "@/app/exercise/workouts/forms";
import { requireParent } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Workouts" };

// TODO (UX): plain working starter.
export default async function WorkoutsPage() {
  await requireParent();
  const supabase = await createClient();
  const [people, workouts, steps, plan, exercises] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, name:display_name")
      .order("role", { ascending: false })
      .order("display_name"),
    supabase
      .from("workouts")
      .select("*")
      .order("active", { ascending: false })
      .order("name"),
    supabase.from("workout_exercises").select("*").order("sort_order"),
    supabase.from("workout_plan").select("*"),
    supabase
      .from("exercises")
      .select("id, name")
      .eq("active", true)
      .order("name"),
  ]);
  const error =
    people.error ??
    workouts.error ??
    steps.error ??
    plan.error ??
    exercises.error;
  if (error) throw new Error(error.message);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 p-6">
      <Link href="/exercise" className="text-sm text-muted-foreground">
        ← Exercise
      </Link>
      <h1 className="text-2xl font-semibold">Workouts and weekly plan</h1>

      <details>
        <summary className="font-medium">Add a workout</summary>
        <WorkoutForm />
      </details>

      <ul className="divide-y">
        {workouts.data!.map((w) => {
          const mine = steps.data!.filter((s) => s.workout_id === w.id);
          const slots = plan
            .data!.filter((s) => s.workout_id === w.id)
            .map((s) => `${s.profile_id}:${s.day}`)
            .sort();
          return (
            <li key={w.id} className="py-2">
              <details>
                <summary>
                  {w.icon} {w.name} ({mine.length}){!w.active && " · archived"}
                </summary>
                <WorkoutForm workout={w} />
                <h3 className="pt-4 text-sm font-medium">Exercises</h3>
                {mine.map((s) => (
                  <StepForm
                    key={s.id}
                    workout={w.id}
                    step={s}
                    exercises={exercises.data!}
                  />
                ))}
                <StepForm
                  workout={w.id}
                  exercises={exercises.data!}
                  next={(mine.at(-1)?.sort_order ?? -1) + 1}
                />
                <h3 className="pt-4 text-sm font-medium">Days</h3>
                <PlanForm workout={w.id} people={people.data!} slots={slots} />
              </details>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
