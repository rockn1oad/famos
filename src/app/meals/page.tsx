import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { requireProfile } from "@/lib/auth/dal";
import {
  addDays,
  dayOfWeek,
  formatDay,
  isDate,
  today,
  weekStart,
} from "@/lib/dates";
import { getWeek } from "@/lib/meals/queries";
import { PLAN_SLOTS, SPECIAL_LABELS, type PlanSlot } from "@/lib/meals/slots";

export const metadata: Metadata = { title: "Meal plan" };

// TODO (UX): plain working starter.
export default async function MealPlanPage({
  searchParams,
}: PageProps<"/meals">) {
  const me = await requireProfile();
  const { week } = await searchParams;
  const now = today();
  const start = weekStart(isDate(week) ? week : now);
  const { plan, themes } = await getWeek(start);

  const planned = new Map(
    plan.map((p) => [`${p.plan_date}|${p.meal_slot}`, p]),
  );
  const themeByDay = new Map(themes.map((t) => [t.day_of_week, t]));
  const isParent = me.role === "parent";
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 p-6">
      <Link href="/" className="text-sm text-muted-foreground">
        ← Home
      </Link>
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Meal plan</h1>
        <Button asChild size="sm" variant="outline">
          <Link href="/meals/log">What I ate</Link>
        </Button>
      </header>

      <nav className="flex items-center justify-between text-sm">
        <Link href={`/meals?week=${addDays(start, -7)}`} className="underline">
          ← Previous
        </Link>
        <span className="font-medium">
          {formatDay(start)} – {formatDay(addDays(start, 6))}
        </span>
        <Link href={`/meals?week=${addDays(start, 7)}`} className="underline">
          Next →
        </Link>
      </nav>
      {weekStart(now) !== start && (
        <Link href="/meals" className="text-sm text-muted-foreground underline">
          Back to this week
        </Link>
      )}

      <ul className="flex flex-col gap-3">
        {days.map((day) => {
          const theme = themeByDay.get(dayOfWeek(day));
          return (
            <li
              key={day}
              className={`rounded-xl border p-3 ${day === now ? "bg-muted" : "bg-card"}`}
            >
              <h2 className="font-medium">
                {formatDay(day)}
                {day === now && " (today)"}
                {theme && (
                  <span className="ml-2 text-sm font-normal text-muted-foreground">
                    {theme.icon} {theme.label}
                  </span>
                )}
              </h2>
              <ul className="mt-2 flex flex-col gap-1">
                {PLAN_SLOTS.map((slot) => (
                  <li key={slot} className="flex items-baseline gap-2 text-sm">
                    <span className="w-14 shrink-0 text-muted-foreground capitalize">
                      {slot}
                    </span>
                    <Meal item={planned.get(`${day}|${slot}`)} />
                    {isParent && <ChangeLink day={day} slot={slot} />}
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </main>
  );
}

type Item = Awaited<ReturnType<typeof getWeek>>["plan"][number];

function Meal({ item }: { item?: Item }) {
  if (!item) return <span className="text-muted-foreground">Nothing yet</span>;
  return (
    <span className="flex-1">
      {item.recipe ? (
        <Link href={`/recipes/${item.recipe.id}`} className="underline">
          {item.recipe.icon} {item.recipe.name}
        </Link>
      ) : item.special ? (
        SPECIAL_LABELS[item.special as keyof typeof SPECIAL_LABELS]
      ) : null}
      {item.note && (
        <span className="text-muted-foreground"> · {item.note}</span>
      )}
    </span>
  );
}

function ChangeLink({ day, slot }: { day: string; slot: PlanSlot }) {
  return (
    <Link
      href={`/meals/${day}/${slot}`}
      className="ml-auto text-muted-foreground underline"
    >
      Change
    </Link>
  );
}
