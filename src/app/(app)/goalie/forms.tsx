"use client";

import { useActionState } from "react";

import {
  saveDrill,
  saveResource,
  saveSession,
  saveSessionDrill,
  type FormState,
} from "@/app/(app)/goalie/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// TODO (UX): plain working starters.

const select = "h-9 rounded-md border bg-background px-2 text-sm";

/** Counts successful saves, so an "add" form can clear itself. */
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

function Field({
  id,
  label,
  ...props
}: { id: string; label: string } & React.ComponentProps<typeof Input>) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} {...props} />
    </div>
  );
}

function Remove({ pending }: { pending: boolean }) {
  return (
    <Button
      type="submit"
      size="sm"
      variant="ghost"
      name="remove"
      value="1"
      disabled={pending}
      onClick={(e) => {
        if (!window.confirm("Remove this?")) e.preventDefault();
      }}
    >
      Remove
    </Button>
  );
}

export type DrillValues = {
  id: string;
  name: string;
  focus: string | null;
  minutes: number;
  description: string | null;
  video_url: string | null;
  active: boolean;
};

export function DrillForm({ drill: d }: { drill?: DrillValues }) {
  const [state, action, pending] = useSave(saveDrill);
  const key = d?.id ?? "new";
  return (
    <form
      key={d ? JSON.stringify(d) : state.saves}
      action={action}
      className="flex flex-col gap-3 pt-3"
    >
      {d && <input type="hidden" name="id" value={d.id} />}
      <Field
        id={`name-${key}`}
        label="Drill"
        name="name"
        defaultValue={d?.name}
        maxLength={120}
        required
      />
      <div className="grid grid-cols-2 gap-3">
        <Field
          id={`focus-${key}`}
          label="Works on"
          name="focus"
          defaultValue={d?.focus ?? ""}
          maxLength={40}
        />
        <Field
          id={`minutes-${key}`}
          label="Minutes"
          name="minutes"
          type="number"
          min={1}
          max={240}
          defaultValue={d?.minutes ?? 5}
          required
        />
      </div>
      <Field
        id={`description-${key}`}
        label="How to do it"
        name="description"
        defaultValue={d?.description ?? ""}
        maxLength={2000}
      />
      <Field
        id={`video-${key}`}
        label="Video link"
        name="video_url"
        defaultValue={d?.video_url ?? ""}
        maxLength={500}
      />
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="active"
          defaultChecked={d?.active ?? true}
        />
        In use (untick to archive)
      </label>
      <Button type="submit" disabled={pending} className="self-start">
        {d ? "Save" : "Add drill"}
      </Button>
      <Status state={state} />
    </form>
  );
}

export type ResourceValues = {
  id: string;
  title: string;
  url: string;
  notes: string | null;
};

export function ResourceForm({ resource: r }: { resource?: ResourceValues }) {
  const [state, action, pending] = useSave(saveResource);
  const key = r?.id ?? "new";
  return (
    <form
      key={r ? JSON.stringify(r) : state.saves}
      action={action}
      className="flex flex-col gap-3 pt-3"
    >
      {r && <input type="hidden" name="id" value={r.id} />}
      <Field
        id={`url-${key}`}
        label="Link"
        name="url"
        defaultValue={r?.url}
        maxLength={500}
        required
      />
      <Field
        id={`title-${key}`}
        label="Title"
        name="title"
        defaultValue={r?.title}
        maxLength={200}
      />
      <Field
        id={`notes-${key}`}
        label="Notes"
        name="notes"
        defaultValue={r?.notes ?? ""}
        maxLength={2000}
      />
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {r ? "Save" : "Add link"}
        </Button>
        {r && <Remove pending={pending} />}
      </div>
      <Status state={state} />
    </form>
  );
}

export type SessionValues = {
  id: string;
  profile_id: string;
  session_date: string;
  title: string | null;
  notes: string | null;
  done: boolean;
};

export function SessionForm({
  session: s,
  people,
  today,
}: {
  session?: SessionValues;
  people: { id: string; name: string }[];
  today: string;
}) {
  const [state, action, pending] = useSave(saveSession);
  const key = s?.id ?? "new";
  return (
    <form
      key={s ? JSON.stringify(s) : state.saves}
      action={action}
      className="flex flex-col gap-3 pt-3"
    >
      {s && <input type="hidden" name="id" value={s.id} />}
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <Label htmlFor={`who-${key}`}>For</Label>
          <select
            id={`who-${key}`}
            name="profile_id"
            defaultValue={s?.profile_id ?? people[0]?.id}
            className={select}
          >
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <Field
          id={`date-${key}`}
          label="Ice time"
          name="session_date"
          type="date"
          defaultValue={s?.session_date ?? today}
          required
        />
      </div>
      <Field
        id={`title-${key}`}
        label="Focus"
        name="title"
        defaultValue={s?.title ?? ""}
        maxLength={200}
      />
      <Field
        id={`notes-${key}`}
        label="Notes"
        name="notes"
        defaultValue={s?.notes ?? ""}
        maxLength={2000}
      />
      {s && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="done" defaultChecked={s.done} />
          Done
        </label>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {s ? "Save" : "Plan practice"}
        </Button>
        {s && <Remove pending={pending} />}
      </div>
      <Status state={state} />
    </form>
  );
}

export function SessionDrillForm({
  session,
  row,
  drills,
  next = 0,
}: {
  session: string;
  row?: { id: string; drill_id: string; minutes: number; sort_order: number };
  drills: { id: string; name: string; minutes: number }[];
  next?: number;
}) {
  const [state, action, pending] = useSave(saveSessionDrill);
  return (
    <form
      key={row ? JSON.stringify(row) : state.saves}
      action={action}
      className="py-1"
    >
      <input type="hidden" name="session_id" value={session} />
      {row && <input type="hidden" name="id" value={row.id} />}
      <div className="flex flex-wrap items-center gap-2">
        <Input
          name="sort_order"
          type="number"
          step="1"
          defaultValue={row?.sort_order ?? next}
          aria-label="Order"
          className="w-16"
        />
        <select
          name="drill_id"
          aria-label="Drill"
          defaultValue={row?.drill_id ?? ""}
          className={`${select} flex-1`}
        >
          <option value="">Pick a drill</option>
          {drills.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} ({d.minutes} min)
            </option>
          ))}
        </select>
        <Input
          name="minutes"
          type="number"
          min={1}
          max={240}
          defaultValue={row?.minutes ?? ""}
          placeholder="Min"
          aria-label="Minutes in this practice"
          className="w-20"
        />
        <Button type="submit" size="sm" variant="outline" disabled={pending}>
          {row ? "Save" : "Add"}
        </Button>
        {row && <Remove pending={pending} />}
      </div>
      <Status state={state} />
    </form>
  );
}
