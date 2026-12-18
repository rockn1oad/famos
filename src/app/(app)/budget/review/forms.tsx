"use client";

import { useActionState } from "react";

import type { FormState } from "@/app/(app)/budget/actions";
import { saveLine } from "@/app/(app)/budget/review/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LOG_CATEGORIES, LOG_CATEGORY_KEYS } from "@/lib/money/categories";

// TODO (UX): plain working starter.
export function LineForm({
  line,
}: {
  line: { id: string; description: string; category: string | null };
}) {
  const [state, action, pending] = useActionState(saveLine, {} as FormState);
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={line.id} />
      <Input
        name="description"
        aria-label="Name"
        key={line.description}
        defaultValue={line.description}
        maxLength={300}
        required
      />
      <select
        name="category"
        aria-label={`Category for ${line.description}`}
        key={line.category}
        defaultValue={line.category ?? ""}
        className="h-9 rounded-md border bg-background px-2 text-sm"
      >
        <option value="">No category</option>
        {LOG_CATEGORY_KEYS.map((key) => (
          <option key={key} value={key}>
            {LOG_CATEGORIES[key].label}
          </option>
        ))}
      </select>
      <div className="flex gap-2">
        <Button
          type="submit"
          size="sm"
          name="intent"
          value="approve"
          disabled={pending}
        >
          Add to log
        </Button>
        <Button type="submit" size="sm" variant="outline" disabled={pending}>
          Save for later
        </Button>
      </div>
      {state.message && (
        <p role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      )}
    </form>
  );
}
