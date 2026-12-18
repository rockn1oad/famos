"use client";

import { useActionState } from "react";

import { saveNote, type FormState } from "@/app/(app)/focus/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// TODO (UX): plain working starter.

const select = "h-9 rounded-md border bg-background px-2 text-sm";

export type NoteValues = {
  id: string;
  body: string;
  note_date: string;
  kind: string;
  area: string | null;
  priority: string | null;
  status: string;
};

export function NoteForm({
  person,
  note: n,
  areas,
  today,
}: {
  person: string;
  note?: NoteValues;
  areas: string[];
  today: string;
}) {
  const [state, action, pending] = useActionState(
    async (prev: FormState & { saves?: number }, data: FormData) => {
      const next = await saveNote(prev, data);
      return { ...next, saves: (prev.saves ?? 0) + (next.ok ? 1 : 0) };
    },
    {} as FormState & { saves?: number },
  );
  const list = `areas-${n?.id ?? "new"}`;

  return (
    // Remount after a save, so boxes show what was stored.
    <form
      key={n ? JSON.stringify(n) : state.saves}
      action={action}
      className="flex flex-col gap-2 pt-2"
    >
      <input type="hidden" name="profile_id" value={person} />
      {n && <input type="hidden" name="id" value={n.id} />}
      <textarea
        name="body"
        aria-label="Note"
        defaultValue={n?.body}
        maxLength={2000}
        rows={2}
        required
        className="rounded-md border bg-background p-2 text-sm"
      />
      <div className="flex flex-wrap gap-2">
        <select
          name="kind"
          aria-label="Kind"
          defaultValue={n?.kind ?? "train"}
          className={select}
        >
          <option value="train">To practise</option>
          <option value="talk">To talk about</option>
        </select>
        <Input
          name="note_date"
          type="date"
          aria-label="Date"
          defaultValue={n?.note_date ?? today}
          className="w-40"
          required
        />
        <Input
          name="area"
          list={list}
          aria-label="Area"
          placeholder="Area"
          defaultValue={n?.area ?? ""}
          maxLength={40}
          className="w-36"
        />
        <datalist id={list}>
          {areas.map((a) => (
            <option key={a} value={a} />
          ))}
        </datalist>
        <select
          name="priority"
          aria-label="Priority"
          defaultValue={n?.priority ?? ""}
          className={select}
        >
          <option value="">No priority</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        {n && (
          <select
            name="status"
            aria-label="Status"
            defaultValue={n.status}
            className={select}
          >
            <option value="new">New</option>
            <option value="working">Working on it</option>
            <option value="improving">Improving</option>
            <option value="solved">Solved</option>
          </select>
        )}
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {n ? "Save" : "Save note"}
        </Button>
        {n && (
          <Button
            type="submit"
            size="sm"
            variant="ghost"
            name="remove"
            value="1"
            disabled={pending}
            onClick={(e) => {
              if (!window.confirm("Delete this note?")) e.preventDefault();
            }}
          >
            Delete
          </Button>
        )}
      </div>
      <p
        aria-live="polite"
        className={`text-sm ${state.ok ? "" : "text-destructive"}`}
      >
        {state.message}
      </p>
    </form>
  );
}
