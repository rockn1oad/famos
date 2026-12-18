"use client";

import { startTransition, useActionState } from "react";

import {
  markDone,
  saveJob,
  type FormState,
} from "@/app/(app)/maintenance/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// TODO (UX): plain working starters.

function Status({ state }: { state: FormState }) {
  return (
    <p
      aria-live="polite"
      className={`text-sm ${state.ok ? "" : "text-destructive"}`}
    >
      {state.message}
    </p>
  );
}

export function DoneForm({
  id,
  name,
  today,
}: {
  id: string;
  name: string;
  today: string;
}) {
  const [state, action, pending] = useActionState(markDone, {} as FormState);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <Input
        name="on"
        type="date"
        defaultValue={today}
        max={today}
        aria-label={`Done on, ${name}`}
        className="w-40"
      />
      <Button type="submit" size="sm" disabled={pending}>
        Done
      </Button>
      <Status state={state} />
    </form>
  );
}

export type JobValues = {
  id: string;
  name: string;
  icon: string;
  category: string | null;
  frequency_days: number | null;
  last_done: string | null;
  next_due: string | null;
  notes: string | null;
  assigned_to: string | null;
  active: boolean;
};

export function JobForm({
  job: j,
  people,
  categories,
}: {
  job?: JobValues;
  people: { id: string; name: string }[];
  categories: string[];
}) {
  // Submitted from onSubmit because React 19 clears a form after its action
  // even when the save is refused (facebook/react#29034).
  const [state, action, pending] = useActionState(
    async (prev: FormState & { saves: number }, data: FormData) => {
      const next = await saveJob(prev, data);
      return { ...next, saves: prev.saves + (next.ok ? 1 : 0) };
    },
    { saves: 0 } as FormState & { saves: number },
  );
  const id = (f: string) => `${f}-${j?.id ?? "new"}`;
  const field = (name: string, label: string, props: object) => (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id(name)}>{label}</Label>
      <Input id={id(name)} name={name} {...props} />
    </div>
  );

  return (
    <form
      key={j ? JSON.stringify(j) : state.saves}
      action={action}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="flex flex-col gap-3 pt-3"
    >
      {j && <input type="hidden" name="id" value={j.id} />}
      {field("name", "Job", {
        defaultValue: j?.name,
        maxLength: 200,
        required: true,
      })}
      <div className="grid grid-cols-2 gap-3">
        {field("icon", "Icon", { defaultValue: j?.icon, maxLength: 16 })}
        {field("category", "Category", {
          defaultValue: j?.category ?? "",
          maxLength: 60,
          list: id("categories"),
        })}
        <datalist id={id("categories")}>
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        {field("frequency_days", "Every (days)", {
          type: "number",
          min: 1,
          max: 3650,
          defaultValue: j?.frequency_days ?? "",
        })}
        <div className="flex flex-col gap-1">
          <Label htmlFor={id("assigned_to")}>Who</Label>
          <select
            id={id("assigned_to")}
            name="assigned_to"
            defaultValue={j?.assigned_to ?? ""}
            className="h-9 rounded-md border bg-background px-2 text-sm"
          >
            <option value="">—</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        {field("last_done", "Last done", {
          type: "date",
          defaultValue: j?.last_done ?? "",
        })}
        {field("next_due", "Next due", {
          type: "date",
          defaultValue: j?.next_due ?? "",
        })}
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={id("notes")}>Notes</Label>
        <textarea
          id={id("notes")}
          name="notes"
          defaultValue={j?.notes ?? ""}
          maxLength={10_000}
          rows={3}
          className="rounded-md border bg-background p-2 text-sm"
        />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="active"
          defaultChecked={j?.active ?? true}
        />
        In use (untick to archive)
      </label>
      <Button type="submit" disabled={pending} className="self-start">
        {j ? "Save" : "Add job"}
      </Button>
      <Status state={state} />
    </form>
  );
}
