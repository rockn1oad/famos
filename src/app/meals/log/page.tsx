import type { Metadata } from "next";
import Link from "next/link";

import { removeLog } from "@/app/meals/actions";
import { Button } from "@/components/ui/button";
import { requireProfile } from "@/lib/auth/dal";
import { formatDay, today } from "@/lib/dates";
import {
  getCalorieGoal,
  getLogs,
  logCalories,
  recipeOptions,
} from "@/lib/meals/queries";
import { LOG_SLOTS } from "@/lib/meals/slots";

import { LogForm } from "./log-form";

export const metadata: Metadata = { title: "What I ate" };

// TODO (UX): plain working starter.
export default async function MealLogPage() {
  const me = await requireProfile();
  const date = today();
  const [logs, goal, recipes] = await Promise.all([
    getLogs(me.id, date),
    getCalorieGoal(me.id),
    recipeOptions(),
  ]);

  const total = Math.round(logs.reduce((sum, l) => sum + logCalories(l), 0));
  // Pre-select the meal that's probably being eaten right now.
  const hour = Number(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Moncton",
      hour: "numeric",
      hourCycle: "h23",
    }).format(new Date()),
  );
  const defaultSlot =
    hour < 10
      ? "breakfast"
      : hour < 14
        ? "lunch"
        : hour < 20
          ? "dinner"
          : "snack";

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/meals" className="text-sm text-muted-foreground">
        ← Meal plan
      </Link>
      <h1 className="text-2xl font-semibold">What I ate</h1>
      <p className="text-sm text-muted-foreground">
        {formatDay(date)} · {total} cal
        {goal?.calorie_goal != null &&
          ` of ${Math.round(goal.calorie_goal)} (${goal.calorie_mode})`}
      </p>

      {logs.length === 0 ? (
        <p className="text-muted-foreground">Nothing logged today.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {LOG_SLOTS.flatMap((slot) =>
            logs
              .filter((l) => l.meal_slot === slot)
              .map((l) => (
                <li key={l.id} className="flex items-center gap-2 text-sm">
                  <span className="w-20 shrink-0 text-muted-foreground capitalize">
                    {slot}
                  </span>
                  <span className="flex-1">
                    {l.recipe
                      ? `${l.recipe.icon} ${l.recipe.name}`
                      : `${l.custom_icon ?? "🍽️"} ${l.custom_label}`}
                    {logCalories(l) > 0 &&
                      ` · ${Math.round(logCalories(l))} cal`}
                  </span>
                  <form action={removeLog}>
                    <input type="hidden" name="id" value={l.id} />
                    <Button
                      type="submit"
                      variant="ghost"
                      size="sm"
                      aria-label="Remove"
                    >
                      ✕
                    </Button>
                  </form>
                </li>
              )),
          )}
        </ul>
      )}

      <LogForm recipes={recipes} defaultSlot={defaultSlot} />
    </main>
  );
}
