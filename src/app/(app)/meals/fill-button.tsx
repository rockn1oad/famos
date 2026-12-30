"use client";

import { Refrigerator, Sparkles } from "lucide-react";
import { useActionState } from "react";

import {
  fillFromPantry,
  fillHealthy,
  type FillState,
} from "@/app/(app)/meals/actions";
import { Button } from "@/components/ui/button";

export function FillHealthyButton({
  start,
  slots,
}: {
  start: string;
  slots: string;
}) {
  const [state, action, pending] = useActionState(fillHealthy, {} as FillState);
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="start" value={start} />
      <input type="hidden" name="slots" value={slots} />
      <Button type="submit" size="sm" disabled={pending}>
        <Sparkles /> {pending ? "Planning…" : "Healthy plan"}
      </Button>
      {state.message && (
        <p role="status" className="max-w-56 text-right text-xs">
          {state.message}
        </p>
      )}
    </form>
  );
}

/** Fill the empty dinners of the next 7 days from what's in the pantry. */
export function FillFromPantryButton({ start }: { start: string }) {
  const [state, action, pending] = useActionState(
    fillFromPantry,
    {} as FillState,
  );
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="start" value={start} />
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        <Refrigerator /> {pending ? "Planning…" : "From what we bought"}
      </Button>
      {state.message && (
        <p role="status" className="max-w-56 text-right text-xs">
          {state.message}
        </p>
      )}
    </form>
  );
}
