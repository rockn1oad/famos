"use client";

import { useActionState } from "react";

import {
  redeem,
  saveExercise,
  saveSetting,
  type FormState,
} from "@/app/(device)/exercise/library/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// TODO (UX): plain working starters.

const select = "h-9 rounded-md border bg-background px-2 text-sm";

type Named = { id: string; name: string };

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

export function RedeemForm({ person }: { person: Named }) {
  const [state, action, pending] = useActionState(redeem, {} as FormState);
  return (
    <form action={action} className="flex flex-col gap-1">
      <input type="hidden" name="person" value={person.id} />
      <div className="flex gap-2">
        <Input
          name="amount"
          type="number"
          step="any"
          min="0.01"
          inputMode="decimal"
          placeholder="Minutes"
          aria-label={`Minutes used by ${person.name}`}
          required
        />
        <Input
          name="note"
          placeholder="Note"
          aria-label="Note"
          maxLength={200}
        />
        <Button type="submit" disabled={pending}>
          Use
        </Button>
      </div>
      <Status state={state} />
    </form>
  );
}

export type ExerciseValues = {
  id: string;
  name: string;
  icon: string;
  unit_label: string;
  default_minutes: number;
  difficulty: string;
  track_type: string;
  base_target: number;
  categories: string[];
  description: string;
  video_url: string | null;
  active: boolean;
};

export function ExerciseForm({
  exercise: e,
  assigned = [],
  people,
  categories,
}: {
  exercise?: ExerciseValues;
  assigned?: string[];
  people: Named[];
  categories: { key: string; label: string }[];
}) {
  const [state, action, pending] = useActionState(
    async (prev: FormState & { added?: number }, formData: FormData) => {
      const next = await saveExercise(prev, formData);
      // A new count clears the add form.
      return {
        ...next,
        added: (prev.added ?? 0) + (next.ok && !e ? 1 : 0),
      };
    },
    {} as FormState & { added?: number },
  );
  const id = (field: string) => `${field}-${e?.id ?? "new"}`;
  const field = (name: string, label: string, props: object) => (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id(name)}>{label}</Label>
      <Input id={id(name)} name={name} {...props} />
    </div>
  );
  // Remount after a save, so selects and boxes show what was stored.
  const key = e ? JSON.stringify([e, assigned]) : state.added;

  return (
    <form key={key} action={action} className="flex flex-col gap-3 pt-3">
      {e && <input type="hidden" name="id" value={e.id} />}
      {field("name", "Name", {
        defaultValue: e?.name,
        maxLength: 120,
        required: true,
      })}
      <div className="grid grid-cols-2 gap-3">
        {field("icon", "Icon", { defaultValue: e?.icon, maxLength: 16 })}
        {field("unit_label", "Described as", {
          defaultValue: e?.unit_label,
          maxLength: 60,
        })}
        {field("default_minutes", "Screen minutes", {
          type: "number",
          step: "any",
          min: 0,
          defaultValue: e?.default_minutes ?? 5,
          required: true,
        })}
        {field("base_target", "First goal", {
          type: "number",
          step: "any",
          min: 0.01,
          defaultValue: e?.base_target ?? 10,
          required: true,
        })}
        <div className="flex flex-col gap-1">
          <Label htmlFor={id("difficulty")}>Difficulty</Label>
          <select
            id={id("difficulty")}
            name="difficulty"
            defaultValue={e?.difficulty ?? "easy"}
            className={select}
          >
            <option value="easy">Easy (×1)</option>
            <option value="medium">Medium (×2)</option>
            <option value="hard">Hard (×3)</option>
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor={id("track_type")}>Counted in</Label>
          <select
            id={id("track_type")}
            name="track_type"
            defaultValue={e?.track_type ?? "reps"}
            className={select}
          >
            {["reps", "seconds", "minutes", "distance"].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
      </div>
      <fieldset className="flex flex-wrap gap-3 text-sm">
        <legend className="font-medium">Categories</legend>
        {categories.map((c) => (
          <label key={c.key} className="flex items-center gap-1">
            <input
              type="checkbox"
              name="categories"
              value={c.key}
              defaultChecked={e?.categories.includes(c.key)}
            />
            {c.label}
          </label>
        ))}
      </fieldset>
      <fieldset className="flex flex-wrap gap-3 text-sm">
        <legend className="font-medium">Only for (none = everyone)</legend>
        {people.map((p) => (
          <label key={p.id} className="flex items-center gap-1">
            <input
              type="checkbox"
              name="assigned"
              value={p.id}
              defaultChecked={assigned.includes(p.id)}
            />
            {p.name}
          </label>
        ))}
      </fieldset>
      {field("description", "How to do it", {
        defaultValue: e?.description,
        maxLength: 2000,
      })}
      {field("video_url", "Video link", {
        type: "url",
        defaultValue: e?.video_url ?? "",
      })}
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="active"
          defaultChecked={e?.active ?? true}
        />
        In use (untick to archive)
      </label>
      <Button type="submit" disabled={pending} className="self-start">
        {e ? "Save" : "Add exercise"}
      </Button>
      <Status state={state} />
    </form>
  );
}

export function SettingForm({
  exercise,
  person,
  minutes,
  target,
}: {
  exercise: string;
  person: Named;
  minutes: number | null;
  target: number | null;
}) {
  const [state, action, pending] = useActionState(saveSetting, {} as FormState);
  return (
    <form
      key={`${minutes}-${target}`}
      action={action}
      className="flex flex-col gap-1"
    >
      <input type="hidden" name="exercise_id" value={exercise} />
      <input type="hidden" name="profile_id" value={person.id} />
      <div className="flex items-center gap-2 text-sm">
        <span className="w-20 truncate">{person.name}</span>
        <Input
          name="minutes"
          type="number"
          step="any"
          min="0"
          defaultValue={minutes ?? ""}
          placeholder="Minutes"
          aria-label={`Minutes for ${person.name}`}
        />
        <Input
          name="target"
          type="number"
          step="any"
          min="0.01"
          defaultValue={target ?? ""}
          placeholder="Goal"
          aria-label={`Goal for ${person.name}`}
        />
        <Button type="submit" size="sm" variant="outline" disabled={pending}>
          Save
        </Button>
      </div>
      <Status state={state} />
    </form>
  );
}
