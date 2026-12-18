"use client";

import { useActionState } from "react";

import type { FormState } from "@/app/(app)/budget/actions";
import { addEntry, updateEntry } from "@/app/(app)/budget/spending/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LOG_CATEGORIES, LOG_CATEGORY_KEYS } from "@/lib/money/categories";

// TODO (UX): plain working starters.

export function EntryForm({
  entry,
  today,
}: {
  entry?: {
    id: string;
    name: string;
    category: string;
    amount: number;
    log_date: string;
    note: string | null;
  };
  today: string;
}) {
  const [state, action, pending] = useActionState(
    async (prev: FormState & { added?: number }, formData: FormData) => {
      const next = await (entry ? updateEntry : addEntry)(prev, formData);
      // A new count clears the add form, even for the same thing twice.
      return {
        ...next,
        added: (prev.added ?? 0) + (next.ok && !entry ? 1 : 0),
      };
    },
    {} as FormState & { added?: number },
  );
  const id = (field: string) => `${field}-${entry?.id ?? "new"}`;

  return (
    <form
      key={state.added ?? 0}
      action={action}
      className="flex flex-col gap-3 pt-3"
    >
      {entry && <input type="hidden" name="id" value={entry.id} />}
      <div className="flex flex-col gap-2">
        <Label htmlFor={id("name")}>What</Label>
        <Input
          id={id("name")}
          name="name"
          defaultValue={entry?.name}
          maxLength={300}
          required
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor={id("amount")}>Amount</Label>
          <Input
            id={id("amount")}
            name="amount"
            type="number"
            step="0.01"
            min="0.01"
            inputMode="decimal"
            defaultValue={entry?.amount}
            required
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={id("log_date")}>Date</Label>
          <Input
            id={id("log_date")}
            name="log_date"
            type="date"
            defaultValue={entry?.log_date ?? today}
            required
          />
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={id("category")}>Category</Label>
        <select
          id={id("category")}
          name="category"
          // React doesn't move a select's default after saving; remount it.
          key={entry?.category}
          defaultValue={entry?.category ?? "living"}
          className="h-9 rounded-md border bg-transparent px-3 text-sm"
        >
          {LOG_CATEGORY_KEYS.map((key) => (
            <option key={key} value={key}>
              {LOG_CATEGORIES[key].icon} {LOG_CATEGORIES[key].label}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={id("note")}>Note</Label>
        <Input
          id={id("note")}
          name="note"
          defaultValue={entry?.note ?? ""}
          maxLength={500}
        />
      </div>
      {!entry && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="on_card" defaultChecked />
          On the credit card (settle it later)
        </label>
      )}
      <Button type="submit" disabled={pending} className="self-start">
        {entry ? "Save" : "Add"}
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
