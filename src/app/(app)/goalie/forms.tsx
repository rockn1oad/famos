"use client";

import { useActionState, useEffect, useState } from "react";

import {
  saveDrill,
  saveResource,
  saveSession,
  type FormState,
} from "@/app/(app)/goalie/actions";
import { DiagramEditor } from "@/components/goalie/diagram-editor";
import { VideoField } from "@/components/goalie/video-field";
import { useCloseDialog } from "@/app/(app)/goalie/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Diagram } from "@/lib/coach/diagram";
import { TEAMS } from "@/lib/coach/teams";

// TODO (UX): plain working starters.

const select = "h-9 rounded-md border bg-background px-2 text-sm";

/** Counts successful saves, so an "add" form can clear itself. */
function useSave(
  save: (prev: FormState, data: FormData) => Promise<FormState>,
) {
  const result = useActionState(
    async (prev: FormState & { saves?: number }, data: FormData) => {
      const next = await save(prev, data);
      return { ...next, saves: (prev.saves ?? 0) + (next.ok ? 1 : 0) };
    },
    {} as FormState & { saves?: number },
  );
  // In a dialog, a successful save closes it.
  const close = useCloseDialog();
  const saves = result[0].saves;
  useEffect(() => {
    if (saves) close?.();
  }, [saves, close]);
  return result;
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
  diagram: Diagram | null;
  /** Your own uploaded video: where it's stored, and a link to play it now. */
  video_path: string | null;
  video_src: string | null;
  active: boolean;
  goalie_only: boolean;
};

export function DrillForm({ drill: d }: { drill?: DrillValues }) {
  const [state, action, pending] = useSave(saveDrill);
  const [uploading, setUploading] = useState(false);
  const key = d?.id ?? "new";
  return (
    <form
      // video_src is a fresh link on every load, so it can't be part of the key.
      key={d ? JSON.stringify({ ...d, video_src: null }) : state.saves}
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
      <div className="flex flex-col gap-1">
        <Label>Diagram (optional)</Label>
        <DiagramEditor name="diagram" initial={d?.diagram ?? null} />
      </div>
      <Field
        id={`video-${key}`}
        label="Video link"
        name="video_url"
        defaultValue={d?.video_url ?? ""}
        maxLength={500}
      />
      <div className="flex flex-col gap-1">
        <Label>Or upload your own video</Label>
        <VideoField
          name="video_path"
          initialPath={d?.video_path ?? null}
          initialSrc={d?.video_src ?? null}
          onBusyChange={setUploading}
        />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="goalie_only"
          defaultChecked={d?.goalie_only ?? false}
        />
        For goalies only (not a team drill)
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="active"
          defaultChecked={d?.active ?? true}
        />
        In use (untick to archive)
      </label>
      <Button
        type="submit"
        disabled={pending || uploading}
        className="self-start"
      >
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
  profile_id: string | null;
  team: string | null;
  session_date: string;
  start_time: string | null;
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
      <div className="flex flex-col gap-1">
        <Label htmlFor={`who-${key}`}>For</Label>
        <select
          id={`who-${key}`}
          name="who"
          defaultValue={
            s?.team ? `team:${s.team}` : (s?.profile_id ?? people[0]?.id)
          }
          className={select}
        >
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
          {TEAMS.map((t) => (
            <option key={t.slug} value={`team:${t.slug}`}>
              {t.label}
            </option>
          ))}
        </select>
      </div>
      <fieldset className="flex flex-col gap-1">
        <legend className="text-sm leading-none font-medium">Ice time</legend>
        <div className="grid grid-cols-2 gap-3 pt-1">
          <Input
            name="session_date"
            type="date"
            defaultValue={s?.session_date ?? today}
            aria-label="Date"
            required
          />
          <Input
            name="start_time"
            type="time"
            defaultValue={s?.start_time?.slice(0, 5) ?? ""}
            aria-label="Start time"
          />
        </div>
      </fieldset>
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
