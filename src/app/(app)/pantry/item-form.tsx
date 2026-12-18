"use client";

import { useActionState } from "react";

import { saveItem, type FormState } from "@/app/(app)/pantry/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { STATUS_LABELS, STATUSES } from "@/lib/pantry/status";

type Item = {
  id: string;
  name: string;
  quantity: string | null;
  status: string;
  notes: string | null;
  perishable: boolean;
  staple: boolean;
  location_id: string;
};

const selectClass = "rounded-md border bg-transparent px-3 py-2 text-sm";

// TODO (UX): plain working starter. Add (no item) or edit (item).
export function ItemForm({
  locations,
  locationId,
  item,
  onAdded,
}: {
  locations: { id: string; label: string }[];
  locationId: string;
  item?: Item;
  /** Called after a new item is saved (the add drawer closes itself). */
  onAdded?: () => void;
}) {
  const [state, action, pending] = useActionState(
    async (prev: FormState, formData: FormData) => {
      const next = await saveItem(prev, formData);
      if (next.ok) onAdded?.();
      return next;
    },
    {} as FormState,
  );

  return (
    // key resets the fields after an add
    <form
      key={state.ok ? state.message : "form"}
      action={action}
      className="flex flex-col gap-4"
    >
      {item && <input type="hidden" name="id" value={item.id} />}
      <div className="flex flex-col gap-2">
        <Label htmlFor="name">Name</Label>
        <Input
          id="name"
          name="name"
          defaultValue={item?.name}
          maxLength={120}
          required
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="quantity">Quantity (optional)</Label>
          <Input
            id="quantity"
            name="quantity"
            defaultValue={item?.quantity ?? ""}
            maxLength={60}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="locationId">Stored in</Label>
          <select
            id="locationId"
            name="locationId"
            defaultValue={item?.location_id ?? locationId}
            className={selectClass}
          >
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      {item && (
        <>
          <div className="flex flex-col gap-2">
            <Label htmlFor="status">Stock</Label>
            <select
              id="status"
              name="status"
              defaultValue={item.status}
              className={selectClass}
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="notes">Notes (optional)</Label>
            <Input
              id="notes"
              name="notes"
              defaultValue={item.notes ?? ""}
              maxLength={500}
            />
          </div>
        </>
      )}
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="perishable"
          defaultChecked={item?.perishable}
        />
        Goes off quickly
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          name="staple"
          defaultChecked={item?.staple}
          className="mt-1"
        />
        <span>
          Always keep in stock
          <span className="block text-muted-foreground">
            Goes on the shopping list by itself when we run out. Leave it off
            for things we only need for some recipes.
          </span>
        </span>
      </label>
      <p
        aria-live="polite"
        className={`min-h-5 text-sm ${state.ok ? "text-foreground" : "text-destructive"}`}
      >
        {state.message}
      </p>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : item ? "Save" : "Add"}
      </Button>
    </form>
  );
}
