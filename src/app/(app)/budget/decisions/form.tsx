"use client";

import { useActionState } from "react";

import type { FormState } from "@/app/(app)/budget/actions";
import { addDecision } from "@/app/(app)/budget/decisions/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// TODO (UX): plain working starter.
export function DecisionForm() {
  const [state, action, pending] = useActionState(
    async (prev: FormState & { added?: number }, formData: FormData) => {
      const next = await addDecision(prev, formData);
      return { ...next, added: (prev.added ?? 0) + (next.ok ? 1 : 0) };
    },
    {} as FormState & { added?: number },
  );
  return (
    <form
      key={state.added ?? 0}
      action={action}
      className="flex flex-col gap-3 pt-3"
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="name">What</Label>
        <Input id="name" name="name" maxLength={160} required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="estimated_cost">About how much (optional)</Label>
        <Input
          id="estimated_cost"
          name="estimated_cost"
          type="number"
          step="0.01"
          min="0.01"
          inputMode="decimal"
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="note">Note</Label>
        <Input id="note" name="note" maxLength={300} />
      </div>
      <Button type="submit" disabled={pending} className="self-start">
        Add
      </Button>
      <p
        aria-live="polite"
        className={`min-h-5 text-sm ${state.ok ? "text-foreground" : "text-destructive"}`}
      >
        {state.message}
      </p>
    </form>
  );
}
