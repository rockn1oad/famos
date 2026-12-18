"use client";

import { useActionState } from "react";

import { saveGoal, setGoal, type FormState } from "@/app/(app)/goals/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DAYS } from "@/lib/pocket/rules";

// TODO (UX): plain working starters.

const select = "h-9 rounded-md border bg-background px-2 text-sm";

export function TickForm({
  goal,
  day,
  done,
  minutes,
  target,
  label,
}: {
  goal: string;
  day: string;
  done: boolean;
  minutes: number;
  target: number | null;
  label: string;
}) {
  const [state, action, pending] = useActionState(setGoal, {} as FormState);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2 py-2">
      <input type="hidden" name="goal" value={goal} />
      <input type="hidden" name="day" value={day} />
      <span className={`flex-1 ${done ? "line-through opacity-60" : ""}`}>
        {label}
        {target != null && (
          <span className="text-sm text-muted-foreground">
            {" "}
            {minutes}/{target} min
          </span>
        )}
      </span>
      {target != null && !done && (
        <Button
          type="submit"
          size="sm"
          variant="outline"
          name="minutes"
          value={Math.min(target, minutes + 5)}
          disabled={pending}
        >
          +5 min
        </Button>
      )}
      <Button
        type="submit"
        size="sm"
        variant={done ? "outline" : "default"}
        name="done"
        value={String(!done)}
        aria-label={`${done ? "Undo" : "Done"}: ${label}`}
        disabled={pending}
      >
        {done ? "Undo" : "Done"}
      </Button>
      {state.message && (
        <p aria-live="polite" className="w-full text-sm text-destructive">
          {state.message}
        </p>
      )}
    </form>
  );
}

export type GoalValues = {
  id: string;
  title: string;
  icon: string;
  kind: string;
  days: string[] | null;
  time_of_day: string | null;
  time_label: string | null;
  target_minutes: number | null;
  pay: number | null;
  active: boolean;
};

export function GoalForm({
  goal: g,
  people = [],
}: {
  goal?: GoalValues;
  people?: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(
    async (prev: FormState & { added?: number }, formData: FormData) => {
      const next = await saveGoal(prev, formData);
      // A new count clears the add form.
      return { ...next, added: (prev.added ?? 0) + (next.ok && !g ? 1 : 0) };
    },
    {} as FormState & { added?: number },
  );
  const id = (field: string) => `${field}-${g?.id ?? "new"}`;
  const field = (name: string, label: string, props: object) => (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id(name)}>{label}</Label>
      <Input id={id(name)} name={name} {...props} />
    </div>
  );
  const pick = (
    name: string,
    label: string,
    value: string,
    options: string[],
  ) => (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id(name)}>{label}</Label>
      <select id={id(name)} name={name} defaultValue={value} className={select}>
        {options.map((o) => (
          <option key={o} value={o}>
            {o || "anytime"}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    // Remount after a save, so selects and boxes show what was stored.
    <form
      key={g ? JSON.stringify(g) : state.added}
      action={action}
      className="flex flex-col gap-3 pt-3"
    >
      {g && <input type="hidden" name="id" value={g.id} />}
      {field("title", "What", {
        defaultValue: g?.title,
        maxLength: 200,
        required: true,
      })}
      <div className="grid grid-cols-2 gap-3">
        {field("icon", "Icon", { defaultValue: g?.icon, maxLength: 16 })}
        {pick("kind", "Kind", g?.kind ?? "chore", [
          "chore",
          "routine",
          "creative",
          "errand",
        ])}
        {pick("time_of_day", "Time of day", g?.time_of_day ?? "", [
          "",
          "morning",
          "afternoon",
          "evening",
        ])}
        {field("time_label", "Time shown", {
          defaultValue: g?.time_label ?? "",
          maxLength: 40,
        })}
        {field("target_minutes", "Minutes to practise", {
          type: "number",
          min: 1,
          max: 1440,
          defaultValue: g?.target_minutes ?? "",
        })}
        {field("pay", "Pays ($)", {
          type: "number",
          step: "0.01",
          min: 0.01,
          defaultValue: g?.pay ?? "",
        })}
      </div>
      <fieldset className="flex flex-wrap gap-3 text-sm">
        <legend className="font-medium">Days (none = every day)</legend>
        {DAYS.map((d) => (
          <label key={d} className="flex items-center gap-1">
            <input
              type="checkbox"
              name="days"
              value={d}
              defaultChecked={g?.days?.includes(d)}
            />
            {d}
          </label>
        ))}
      </fieldset>
      {!g && (
        <fieldset className="flex flex-wrap gap-3 text-sm">
          <legend className="font-medium">For</legend>
          {people.map((p) => (
            <label key={p.id} className="flex items-center gap-1">
              <input type="checkbox" name="people" value={p.id} />
              {p.name}
            </label>
          ))}
        </fieldset>
      )}
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="active"
          defaultChecked={g?.active ?? true}
        />
        In use (untick to archive)
      </label>
      <Button type="submit" disabled={pending} className="self-start">
        {g ? "Save" : "Add goal"}
      </Button>
      <p
        aria-live="polite"
        className={`text-sm ${state.ok ? "" : "text-destructive"}`}
      >
        {state.message}
      </p>
    </form>
  );
}
