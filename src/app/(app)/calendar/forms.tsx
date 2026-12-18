"use client";

import { useActionState } from "react";

import {
  saveEvent,
  savePlace,
  type FormState,
} from "@/app/(app)/calendar/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { KINDS } from "@/lib/calendar/rules";

// TODO (UX): plain working starters.

const select = "h-9 rounded-md border bg-background px-2 text-sm";

type Named = { id: string; name: string };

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

function Buttons({
  pending,
  add,
  existing,
  state,
}: {
  pending: boolean;
  add: string;
  existing: boolean;
  state: FormState;
}) {
  return (
    <>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {existing ? "Save" : add}
        </Button>
        {existing && (
          <Button
            type="submit"
            variant="ghost"
            name="remove"
            value="1"
            formNoValidate
            disabled={pending}
            onClick={(e) => {
              if (!window.confirm("Remove this?")) e.preventDefault();
            }}
          >
            Remove
          </Button>
        )}
      </div>
      <p
        aria-live="polite"
        className={`text-sm ${state.ok ? "" : "text-destructive"}`}
      >
        {state.message}
      </p>
    </>
  );
}

export type EventValues = {
  id: string;
  kind: string;
  title: string;
  start_date: string;
  end_date: string;
  start_time: string | null;
  place_id: string | null;
  who: string[];
  driver_id: string | null;
  arrive_early_min: number | null;
  arrive_early_max: number | null;
  travel_min: number | null;
  travel_max: number | null;
  detail: string | null;
  note: string | null;
};

export function EventForm({
  event: e,
  people,
  parents,
  places,
  day,
}: {
  event?: EventValues;
  people: Named[];
  parents: Named[];
  places: Named[];
  day: string;
}) {
  const [state, action, pending] = useSave(saveEvent);
  const id = (f: string) => `${f}-${e?.id ?? "new"}`;
  const number = (name: keyof EventValues, label: string) => (
    <Field
      id={id(name)}
      label={label}
      name={name}
      type="number"
      min={0}
      max={1440}
      defaultValue={(e?.[name] as number | null) ?? ""}
    />
  );

  return (
    <form
      key={e ? JSON.stringify(e) : state.saves}
      action={action}
      className="flex flex-col gap-3 pt-3"
    >
      {e && <input type="hidden" name="id" value={e.id} />}
      <Field
        id={id("title")}
        label="What"
        name="title"
        defaultValue={e?.title}
        maxLength={200}
        required
      />
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <Label htmlFor={id("kind")}>Kind</Label>
          <select
            id={id("kind")}
            name="kind"
            defaultValue={e?.kind ?? "sports"}
            className={select}
          >
            {KINDS.map((k) => (
              <option key={k.key} value={k.key}>
                {k.label}
              </option>
            ))}
          </select>
        </div>
        <Field
          id={id("start_time")}
          label="Time"
          name="start_time"
          type="time"
          defaultValue={e?.start_time?.slice(0, 5) ?? ""}
        />
        <Field
          id={id("start_date")}
          label="From"
          name="start_date"
          type="date"
          defaultValue={e?.start_date ?? day}
          required
        />
        <Field
          id={id("end_date")}
          label="To (if more than a day)"
          name="end_date"
          type="date"
          defaultValue={
            e && e.end_date !== e.start_date ? e.end_date : undefined
          }
        />
      </div>
      <fieldset className="flex flex-wrap gap-3 text-sm">
        <legend className="font-medium">Who (none = everyone)</legend>
        {people.map((p) => (
          <label key={p.id} className="flex items-center gap-1">
            <input
              type="checkbox"
              name="who"
              value={p.id}
              defaultChecked={e?.who.includes(p.id)}
            />
            {p.name}
          </label>
        ))}
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        {[
          { name: "place_id", label: "Where", options: places },
          { name: "driver_id", label: "Who's driving", options: parents },
        ].map((f) => (
          <div key={f.name} className="flex flex-col gap-1">
            <Label htmlFor={id(f.name)}>{f.label}</Label>
            <select
              id={id(f.name)}
              name={f.name}
              defaultValue={e?.[f.name as "place_id" | "driver_id"] ?? ""}
              className={select}
            >
              <option value="">—</option>
              {f.options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </div>
        ))}
        {number("arrive_early_min", "Arrive early, from (min)")}
        {number("arrive_early_max", "to (min)")}
        {number("travel_min", "Drive, from (min)")}
        {number("travel_max", "to (min)")}
      </div>
      <Field
        id={id("detail")}
        label="Details"
        name="detail"
        defaultValue={e?.detail ?? ""}
        maxLength={500}
      />
      <Field
        id={id("note")}
        label="Note"
        name="note"
        defaultValue={e?.note ?? ""}
        maxLength={2000}
      />
      <Buttons pending={pending} add="Add event" existing={!!e} state={state} />
    </form>
  );
}

export type PlaceValues = {
  id: string;
  name: string;
  address: string | null;
  notes: string | null;
  drive_minutes: number | null;
};

export function PlaceForm({ place: p }: { place?: PlaceValues }) {
  const [state, action, pending] = useSave(savePlace);
  const id = (f: string) => `${f}-${p?.id ?? "new"}`;
  return (
    <form
      key={p ? JSON.stringify(p) : state.saves}
      action={action}
      className="flex flex-col gap-3 pt-3"
    >
      {p && <input type="hidden" name="id" value={p.id} />}
      <Field
        id={id("place-name")}
        label="Place"
        name="name"
        defaultValue={p?.name}
        maxLength={120}
        required
      />
      <Field
        id={id("address")}
        label="Address"
        name="address"
        defaultValue={p?.address ?? ""}
        maxLength={300}
      />
      <Field
        id={id("drive_minutes")}
        label="Drive from home (min)"
        name="drive_minutes"
        type="number"
        min={1}
        max={1440}
        defaultValue={p?.drive_minutes ?? ""}
      />
      <Field
        id={id("notes")}
        label="Notes"
        name="notes"
        defaultValue={p?.notes ?? ""}
        maxLength={2000}
      />
      <Buttons pending={pending} add="Add place" existing={!!p} state={state} />
    </form>
  );
}
