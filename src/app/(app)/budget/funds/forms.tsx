"use client";

import { useActionState, type ComponentProps } from "react";

import type { FormState } from "@/app/(app)/budget/actions";
import { saveBalance, saveItem } from "@/app/(app)/budget/funds/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// TODO (UX): plain working starters.

function Field({
  label,
  id,
  ...props
}: { label: string; id: string } & ComponentProps<typeof Input>) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} {...props} />
    </div>
  );
}

function Status({ state }: { state: FormState }) {
  return (
    <p
      aria-live="polite"
      className={`min-h-5 text-sm ${state.ok ? "text-foreground" : "text-destructive"}`}
    >
      {state.message}
    </p>
  );
}

export function BalanceForm({
  fund,
}: {
  fund: { id: string; saved: number; goal: number | null };
}) {
  const [state, action, pending] = useActionState(saveBalance, {} as FormState);
  return (
    <form action={action} className="flex flex-col gap-3 pt-3">
      <input type="hidden" name="id" value={fund.id} />
      <div className="grid grid-cols-2 gap-3">
        <Field
          label="Balance now"
          id={`saved-${fund.id}`}
          name="saved"
          type="number"
          step="0.01"
          inputMode="decimal"
          defaultValue={fund.saved}
          required
        />
        <Field
          label="Goal (optional)"
          id={`goal-${fund.id}`}
          name="goal"
          type="number"
          step="0.01"
          min="0.01"
          inputMode="decimal"
          defaultValue={fund.goal ?? ""}
        />
      </div>
      <Button type="submit" size="sm" disabled={pending} className="self-start">
        Save balance
      </Button>
      <Status state={state} />
    </form>
  );
}

export function ItemForm({
  fundId,
  item,
}: {
  fundId: string;
  item?: {
    id: string;
    name: string;
    amount: number;
    due_date: string | null;
    when_label: string | null;
  };
}) {
  const [state, action, pending] = useActionState(
    async (prev: FormState & { added?: number }, formData: FormData) => {
      const next = await saveItem(prev, formData);
      // A new count clears the add form.
      return {
        ...next,
        added: (prev.added ?? 0) + (next.ok && !item ? 1 : 0),
      };
    },
    {} as FormState & { added?: number },
  );
  const id = (field: string) => `${field}-${item?.id ?? fundId}`;
  return (
    <form
      key={state.added ?? 0}
      action={action}
      className="flex flex-col gap-3 pt-3"
    >
      {item ? (
        <input type="hidden" name="id" value={item.id} />
      ) : (
        <input type="hidden" name="fund_id" value={fundId} />
      )}
      <Field
        label="What"
        id={id("name")}
        name="name"
        defaultValue={item?.name}
        maxLength={160}
        required
      />
      <div className="grid grid-cols-2 gap-3">
        <Field
          label="Amount"
          id={id("amount")}
          name="amount"
          type="number"
          step="0.01"
          min="0.01"
          inputMode="decimal"
          defaultValue={item?.amount}
          required
        />
        <Field
          label="Next due"
          id={id("due_date")}
          name="due_date"
          type="date"
          defaultValue={item?.due_date ?? ""}
        />
      </div>
      <Field
        label="When, in words (e.g. Spring)"
        id={id("when_label")}
        name="when_label"
        defaultValue={item?.when_label ?? ""}
        maxLength={60}
      />
      <Button type="submit" size="sm" disabled={pending} className="self-start">
        {item ? "Save" : "Add item"}
      </Button>
      <Status state={state} />
    </form>
  );
}
