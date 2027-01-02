"use client";

import { useActionState } from "react";

import {
  savePlan,
  saveStep,
  saveWorkout,
  type FormState,
} from "@/app/(device)/exercise/workouts/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BLOCKS } from "@/lib/exercise/rules";
import { DAYS } from "@/lib/pocket/rules";

// TODO (UX): plain working starters.

const select = "h-9 rounded-md border bg-background px-2 text-sm";

type Named = { id: string; name: string };

/** Keeps a count of successful saves, so an "add" form can clear itself. */
function useSave(
  save: (prev: FormState, data: FormData) => Promise<FormState>,
) {
  return useActionState(
    async (prev: FormState & { saves?: number }, data: FormData) => {
      const next = await save(prev, data);
      return { ...next, saves: (prev.saves ?? 0) + (next.ok ? 1 : 0) };
    },
    {} as FormState & { saves?: number },
  );
}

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

export type WorkoutValues = {
  id: string;
  name: string;
  icon: string;
  notes: string | null;
  specialty_label: string | null;
  shared: boolean;
  active: boolean;
};

export function WorkoutForm({ workout: w }: { workout?: WorkoutValues }) {
  const [state, action, pending] = useSave(saveWorkout);
  const id = (field: string) => `${field}-${w?.id ?? "new"}`;
  const field = (name: string, label: string, props: object) => (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id(name)}>{label}</Label>
      <Input id={id(name)} name={name} {...props} />
    </div>
  );
  return (
    <form
      key={w ? JSON.stringify(w) : state.saves}
      action={action}
      className="flex flex-col gap-3 pt-3"
    >
      {w && <input type="hidden" name="id" value={w.id} />}
      {field("name", "Name", {
        defaultValue: w?.name,
        maxLength: 120,
        required: true,
      })}
      <div className="grid grid-cols-2 gap-3">
        {field("icon", "Icon", { defaultValue: w?.icon, maxLength: 16 })}
        {field("specialty_label", "Specialty block is called", {
          defaultValue: w?.specialty_label ?? "",
          maxLength: 40,
        })}
      </div>
      {field("notes", "Notes", {
        defaultValue: w?.notes ?? "",
        maxLength: 2000,
      })}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="shared" defaultChecked={w?.shared} />
        Done together (one tick counts for everyone scheduled that day)
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="active"
          defaultChecked={w?.active ?? true}
        />
        In use (untick to archive)
      </label>
      <Button type="submit" disabled={pending} className="self-start">
        {w ? "Save" : "Add workout"}
      </Button>
      <Status state={state} />
    </form>
  );
}

export type StepValues = {
  id: string;
  exercise_id: string;
  target: number | null;
  block: string | null;
  detail: string | null;
  sort_order: number;
};

export function StepForm({
  workout,
  step: s,
  exercises,
  next = 0,
}: {
  workout: string;
  step?: StepValues;
  exercises: Named[];
  next?: number;
}) {
  const [state, action, pending] = useSave(saveStep);
  return (
    <form
      key={s ? JSON.stringify(s) : state.saves}
      action={action}
      className="flex flex-col gap-1 py-2"
    >
      <input type="hidden" name="workout_id" value={workout} />
      {s && <input type="hidden" name="id" value={s.id} />}
      <div className="flex flex-wrap items-center gap-2">
        <Input
          name="sort_order"
          type="number"
          step="1"
          defaultValue={s?.sort_order ?? next}
          aria-label="Order"
          className="w-16"
        />
        <select
          name="exercise_id"
          aria-label="Exercise"
          defaultValue={s?.exercise_id ?? ""}
          className={`${select} flex-1`}
        >
          <option value="">Pick an exercise</option>
          {exercises.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
        <select
          name="block"
          aria-label="Block"
          defaultValue={s?.block ?? ""}
          className={select}
        >
          <option value="">No block</option>
          {Object.entries(BLOCKS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <Input
          name="target"
          type="number"
          step="any"
          min="0.01"
          defaultValue={s?.target ?? ""}
          placeholder="Goal"
          aria-label="Goal"
          className="w-20"
        />
        <Input
          name="detail"
          defaultValue={s?.detail ?? ""}
          placeholder="Note, e.g. 143 shots"
          aria-label="Note"
          maxLength={500}
          className="flex-1"
        />
        <Button type="submit" size="sm" variant="outline" disabled={pending}>
          {s ? "Save" : "Add"}
        </Button>
        {s && (
          <Button
            type="submit"
            size="sm"
            variant="ghost"
            name="remove"
            value="1"
            disabled={pending}
          >
            Remove
          </Button>
        )}
      </div>
      <Status state={state} />
    </form>
  );
}

export function PlanForm({
  workout,
  people,
  slots,
}: {
  workout: string;
  people: Named[];
  slots: string[];
}) {
  const [state, action, pending] = useSave(savePlan);
  return (
    <form
      key={slots.join()}
      action={action}
      className="flex flex-col gap-2 text-sm"
    >
      <input type="hidden" name="workout_id" value={workout} />
      {people.map((p) => (
        <fieldset key={p.id} className="flex flex-wrap items-center gap-2">
          <legend>{p.name}</legend>
          {DAYS.map((day) => (
            <label key={day} className="flex items-center gap-1">
              <input
                type="checkbox"
                name="slot"
                value={`${p.id}:${day}`}
                defaultChecked={slots.includes(`${p.id}:${day}`)}
              />
              {day}
            </label>
          ))}
        </fieldset>
      ))}
      <Button type="submit" size="sm" disabled={pending} className="self-start">
        Save days
      </Button>
      <Status state={state} />
    </form>
  );
}
