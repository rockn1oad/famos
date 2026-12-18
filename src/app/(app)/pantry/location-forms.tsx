"use client";

import { useActionState } from "react";

import {
  deleteLocation,
  saveLocation,
  type FormState,
} from "@/app/(app)/pantry/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Location = { id: string; label: string; icon: string; total: number };

// TODO (UX): plain working starter.
export function LocationRow({ location }: { location: Location }) {
  const [saved, save, saving] = useActionState(saveLocation, {} as FormState);
  const [removed, remove, removing] = useActionState(
    deleteLocation,
    {} as FormState,
  );
  const message = removed.message ?? saved.message;
  const failed = !(removed.ok || saved.ok);

  return (
    <li className="flex flex-col gap-1">
      <div className="flex gap-2">
        <form action={save} className="flex flex-1 gap-2">
          <input type="hidden" name="id" value={location.id} />
          <Input
            name="icon"
            aria-label="Icon"
            defaultValue={location.icon}
            className="w-16"
          />
          <Input
            name="label"
            aria-label="Name"
            defaultValue={location.label}
            maxLength={60}
            required
          />
          <Button type="submit" variant="outline" disabled={saving}>
            Save
          </Button>
        </form>
        <form action={remove}>
          <input type="hidden" name="id" value={location.id} />
          <Button
            type="submit"
            variant="ghost"
            disabled={removing}
            aria-label={`Delete ${location.label}`}
          >
            ✕
          </Button>
        </form>
      </div>
      <p className="text-xs text-muted-foreground">
        {location.total} item{location.total === 1 ? "" : "s"}
      </p>
      {message && (
        <p
          role="status"
          className={`text-sm ${failed ? "text-destructive" : "text-foreground"}`}
        >
          {message}
        </p>
      )}
    </li>
  );
}

export function AddLocation() {
  const [state, action, pending] = useActionState(
    saveLocation,
    {} as FormState,
  );
  return (
    <form
      key={state.ok ? state.message : "form"}
      action={action}
      className="flex flex-col gap-2"
    >
      <div className="flex gap-2">
        <Input
          name="icon"
          aria-label="Icon"
          placeholder="📦"
          className="w-16"
        />
        <Input
          name="label"
          aria-label="New place"
          placeholder="New place, e.g. Garage fridge"
          maxLength={60}
          required
        />
        <Button type="submit" disabled={pending}>
          Add
        </Button>
      </div>
      <p
        aria-live="polite"
        className={`min-h-5 text-sm ${state.ok ? "text-foreground" : "text-destructive"}`}
      >
        {state.message}
      </p>
    </form>
  );
}
