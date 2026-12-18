"use client";

import { useActionState } from "react";

import { logMeal, type LogMealState } from "@/app/(app)/meals/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LOG_SLOTS } from "@/lib/meals/slots";

// TODO (UX): plain working starter.
export function LogForm({
  recipes,
  defaultSlot,
}: {
  recipes: { id: string; name: string; icon: string }[];
  defaultSlot: string;
}) {
  const [state, action, pending] = useActionState(logMeal, {} as LogMealState);

  return (
    // key resets the fields after a successful save
    <form
      key={state.message ?? "form"}
      action={action}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="slot">Meal</Label>
        <select
          id="slot"
          name="slot"
          defaultValue={defaultSlot}
          className="rounded-md border bg-transparent px-3 py-2 capitalize"
        >
          {LOG_SLOTS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="recipeId">A recipe</Label>
        <select
          id="recipeId"
          name="recipeId"
          className="rounded-md border bg-transparent px-3 py-2"
        >
          <option value="">None, I&apos;ll type it</option>
          {recipes.map((r) => (
            <option key={r.id} value={r.id}>
              {r.icon} {r.name}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-[1fr_6rem] gap-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="label">Or something else</Label>
          <Input id="label" name="label" maxLength={120} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="calories">Calories</Label>
          <Input
            id="calories"
            name="calories"
            type="number"
            min={0}
            step="any"
          />
        </div>
      </div>
      <p aria-live="polite" className="min-h-5 text-sm text-destructive">
        {state.message}
      </p>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Add"}
      </Button>
    </form>
  );
}
