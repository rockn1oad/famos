import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { setMeal } from "@/app/(app)/meals/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requireParent } from "@/lib/auth/dal";
import { formatDay, isDate } from "@/lib/dates";
import { getSlot, recipeOptions } from "@/lib/meals/queries";
import { PLAN_SLOTS } from "@/lib/meals/slots";

export const metadata: Metadata = { title: "Plan a meal" };

// TODO (UX): plain working starter.
export default async function PlanSlotPage({
  params,
}: PageProps<"/meals/[date]/[slot]">) {
  await requireParent();
  const { date, slot } = await params;
  const planSlot = PLAN_SLOTS.find((s) => s === slot);
  if (!isDate(date) || !planSlot) notFound();

  const [current, recipes] = await Promise.all([
    getSlot(date, planSlot),
    recipeOptions(),
  ]);
  const choice = current?.recipe_id ? "recipe" : (current?.special ?? "recipe");

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link
        href={`/meals?week=${date}`}
        className="text-sm text-muted-foreground"
      >
        ← Meal plan
      </Link>
      <h1 className="text-2xl font-semibold capitalize">
        {planSlot}, {formatDay(date)}
      </h1>

      <form action={setMeal} className="flex flex-col gap-4">
        <input type="hidden" name="date" value={date} />
        <input type="hidden" name="slot" value={planSlot} />

        <fieldset className="flex flex-col gap-2 text-sm">
          <legend className="mb-1 font-medium">
            What&apos;s for {planSlot}?
          </legend>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="choice"
              value="recipe"
              defaultChecked={choice === "recipe"}
            />
            A recipe
          </label>
          <select
            name="recipeId"
            aria-label="Recipe"
            defaultValue={current?.recipe_id ?? ""}
            className="rounded-md border bg-transparent px-3 py-2"
          >
            <option value="">Pick a recipe…</option>
            {recipes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.icon} {r.name}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="choice"
              value="leftovers"
              defaultChecked={choice === "leftovers"}
            />
            Leftovers
          </label>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="choice"
              value="eatout"
              defaultChecked={choice === "eatout"}
            />
            Eating out
          </label>
          {current && (
            <label className="flex items-center gap-2">
              <input type="radio" name="choice" value="clear" />
              Nothing (clear it)
            </label>
          )}
        </fieldset>

        <div className="flex flex-col gap-2">
          <Label htmlFor="note">Note (optional)</Label>
          <Input
            id="note"
            name="note"
            defaultValue={current?.note ?? ""}
            maxLength={500}
          />
        </div>

        <Button type="submit">Save</Button>
      </form>
    </main>
  );
}
