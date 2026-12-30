import { ChefHat, ChevronLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import {
  AddMeal,
  ChangeMeal,
  MealPickerProvider,
  RemoveMeal,
} from "@/app/(app)/meals/meal-picker";
import {
  FillFromPantryButton,
  FillHealthyButton,
} from "@/app/(app)/meals/fill-button";
import { HelloFreshLink } from "@/components/hellofresh-link";
import { LinkTabs } from "@/components/link-tabs";
import { MealsHeader, Page } from "@/components/meals-header";
import { Stat } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requireProfile } from "@/lib/auth/dal";
import {
  addDays,
  dayOfWeek,
  formatRange,
  isDate,
  today,
  weekStart,
} from "@/lib/dates";
import { getPlan, swapsByRecipe, type Swap } from "@/lib/meals/queries";
import { PLAN_SLOTS, SPECIAL_LABELS, type PlanSlot } from "@/lib/meals/slots";
import { listRecipes } from "@/lib/recipes/queries";

export const metadata: Metadata = { title: "Meal plan" };

const WEEKDAY = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const FILTERS = [
  { key: "both", label: "Lunch + Dinner", slots: PLAN_SLOTS },
  { key: "lunch", label: "Lunch", slots: ["lunch"] as const },
  { key: "dinner", label: "Dinner", slots: ["dinner"] as const },
];

export default async function MealPlanPage({
  searchParams,
}: PageProps<"/meals">) {
  const me = await requireProfile();
  const params = await searchParams;
  const now = today();
  const start = weekStart(isDate(params.week) ? params.week : now);
  const filter = FILTERS.find((f) => f.key === params.slots) ?? FILTERS[0];
  const [{ plan, themes }, swaps, recipes] = await Promise.all([
    getPlan(start, 14),
    swapsByRecipe(),
    me.role === "parent" ? listRecipes({}) : [],
  ]);

  const planned = new Map(
    plan.map((p) => [`${p.plan_date}|${p.meal_slot}`, p]),
  );
  const themeByDay = new Map(themes.map((t) => [t.day_of_week, t]));
  const isParent = me.role === "parent";
  const query = (week: string, slots = filter.key) =>
    `/meals?week=${week}${slots === "both" ? "" : `&slots=${slots}`}`;
  const weeks = [start, addDays(start, 7)];

  return (
    <Page>
      <MealsHeader active="plan" role={me.role}>
        <Stat value={`${plan.length}/28`} label="slots planned" />
        <HelloFreshLink />
        {isParent && (
          <>
            <Button asChild variant="secondary" size="sm">
              <Link href="/meals/from-pantry">
                <ChefHat /> Cook from pantry
              </Link>
            </Button>
            <FillFromPantryButton start={start} />
            <FillHealthyButton start={start} slots={filter.key} />
          </>
        )}
      </MealsHeader>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1">
          <Button asChild variant="ghost" size="icon" aria-label="Earlier">
            <Link href={query(addDays(start, -14))}>
              <ChevronLeft />
            </Link>
          </Button>
          <h2 className="min-w-44 text-center text-lg font-semibold">
            {formatRange(start, addDays(start, 13))}
          </h2>
          <Button asChild variant="ghost" size="icon" aria-label="Later">
            <Link href={query(addDays(start, 14))}>
              <ChevronRight />
            </Link>
          </Button>
        </div>
        {weekStart(now) !== start && (
          <Button asChild variant="secondary" size="sm">
            <Link href={query(weekStart(now))}>This week</Link>
          </Button>
        )}
      </div>

      <LinkTabs
        label="Meals to show"
        active={filter.key}
        tabs={FILTERS.map((f) => ({
          key: f.key,
          label: f.label,
          href: query(start, f.key),
        }))}
      />

      <MealPickerProvider
        recipes={recipes.map(({ id, name, icon, meal_types, photoUrl }) => ({
          id,
          name,
          icon,
          meal_types,
          photoUrl,
        }))}
      >
        {weeks.map((weekFrom, w) => {
          const days = Array.from({ length: 7 }, (_, i) =>
            addDays(weekFrom, i),
          );
          const slots = filter.slots.length * 7;
          const count = days.reduce(
            (n, d) =>
              n + filter.slots.filter((s) => planned.has(`${d}|${s}`)).length,
            0,
          );
          return (
            <section key={weekFrom} className="flex flex-col gap-3">
              <div className="flex items-baseline gap-3">
                <h2 className="text-xl font-bold">Week {w + 1}</h2>
                <p className="text-sm text-muted-foreground">
                  {formatRange(weekFrom, addDays(weekFrom, 6)).replace(
                    /, \d{4}$/,
                    "",
                  )}
                </p>
                <p className="ml-auto text-sm text-muted-foreground">
                  {count} of {slots} planned
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7">
                {days.map((day) => (
                  <DayCard
                    key={day}
                    day={day}
                    isToday={day === now}
                    theme={themeByDay.get(dayOfWeek(day))}
                    slots={filter.slots}
                    planned={planned}
                    swaps={swaps}
                    isParent={isParent}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </MealPickerProvider>
    </Page>
  );
}

type Plan = Awaited<ReturnType<typeof getPlan>>;
type Item = Plan["plan"][number];

function DayCard({
  day,
  isToday,
  theme,
  slots,
  planned,
  swaps,
  isParent,
}: {
  day: string;
  isToday: boolean;
  theme?: Plan["themes"][number];
  slots: readonly PlanSlot[];
  planned: Map<string, Item>;
  swaps: Map<string, Swap[]>;
  isParent: boolean;
}) {
  return (
    <Card
      className={`gap-3 p-2 shadow-none ${isToday ? "ring-2 ring-primary" : ""}`}
    >
      <div className="flex items-center justify-between">
        <span
          className={`text-xs font-semibold tracking-wide ${isToday ? "text-primary" : "text-muted-foreground"}`}
        >
          {isToday ? "TODAY" : WEEKDAY[dayOfWeek(day)]}
        </span>
        <span
          className={`flex size-8 items-center justify-center rounded-full text-base font-semibold tabular-nums ${isToday ? "bg-primary text-primary-foreground" : ""}`}
        >
          {Number(day.slice(8))}
        </span>
      </div>
      {theme && (
        <p className="-mt-1 text-xs text-muted-foreground">{theme.label}</p>
      )}
      {slots.map((slot) => {
        const item = planned.get(`${day}|${slot}`);
        return (
          <div key={slot} className="flex flex-col gap-0.5 border-t pt-2">
            <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
              {slot}
            </span>
            {item ? (
              <div className="flex flex-col gap-1">
                {item.recipe && (
                  <div className="relative">
                    <Photo item={item} />
                    {isParent && (
                      <RemoveMeal
                        date={day}
                        slot={slot}
                        recipeId={item.recipe.id}
                        note={item.note}
                      />
                    )}
                  </div>
                )}
                <div className="flex items-start gap-1">
                  <Meal item={item} />
                  {isParent && (
                    <ChangeMeal
                      date={day}
                      slot={slot}
                      recipeId={item.recipe?.id ?? null}
                      note={item.note}
                    />
                  )}
                </div>
                {swaps.get(item.recipe?.id ?? "")?.map((s) => (
                  <p key={s.who} className="text-xs text-muted-foreground">
                    <span className="font-medium">{s.who}:</span>{" "}
                    {s.recipeId ? (
                      <Link
                        href={`/recipes/${s.recipeId}`}
                        className="hover:underline"
                      >
                        {s.dish}
                      </Link>
                    ) : (
                      s.dish
                    )}
                  </p>
                ))}
              </div>
            ) : isParent ? (
              <AddMeal date={day} slot={slot} />
            ) : (
              <span className="text-sm text-muted-foreground">—</span>
            )}
          </div>
        );
      })}
    </Card>
  );
}

/** The recipe's photo, or its icon. Opens the recipe. */
function Photo({ item }: { item: Item }) {
  return (
    <Link
      href={`/recipes/${item.recipe!.id}`}
      tabIndex={-1}
      aria-hidden
      className="flex aspect-4/3 items-center justify-center overflow-hidden rounded-lg bg-muted text-4xl"
    >
      {item.photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.photoUrl} alt="" className="size-full object-cover" />
      ) : (
        item.recipe!.icon
      )}
    </Link>
  );
}

function Meal({ item }: { item: Item }) {
  return (
    <p className="text-sm leading-snug font-semibold">
      {item.recipe ? (
        <Link href={`/recipes/${item.recipe.id}`} className="hover:underline">
          {item.recipe.name}
        </Link>
      ) : item.special ? (
        SPECIAL_LABELS[item.special as keyof typeof SPECIAL_LABELS]
      ) : null}
      {item.note && (
        <span className="font-normal text-muted-foreground">
          {" "}
          · {item.note}
        </span>
      )}
    </p>
  );
}
