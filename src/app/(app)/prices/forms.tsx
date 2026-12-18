"use client";

import { useActionState, type ComponentProps } from "react";

import {
  addLink,
  addPrice,
  addWatchItem,
  addWatchLink,
  type FormState,
} from "@/app/(app)/prices/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// TODO (UX): plain working starters.

function Field({
  label,
  name,
  ...props
}: { label: string; name: string } & ComponentProps<typeof Input>) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} {...props} />
    </div>
  );
}

function Status({ state }: { state: FormState }) {
  return (
    <p
      aria-live="polite"
      className={`min-h-5 text-sm ${state.ok ? "text-foreground" : "text-destructive"}`}
    >
      {state.message}
    </p>
  );
}

export function PriceForm({
  today,
  stores,
  itemName,
}: {
  today: string;
  stores: string[];
  itemName?: string;
}) {
  const [state, action, pending] = useActionState(addPrice, {} as FormState);
  return (
    <form
      key={state.ok ? state.message : "form"}
      action={action}
      className="flex flex-col gap-3"
    >
      {itemName ? (
        <input type="hidden" name="item_name" value={itemName} />
      ) : (
        <Field label="Item" name="item_name" maxLength={160} required />
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field
          label="Price"
          name="price"
          type="number"
          step="0.01"
          min="0.01"
          inputMode="decimal"
          required
        />
        <Field
          label="Store"
          name="store"
          list="stores"
          maxLength={60}
          required
        />
        <datalist id="stores">
          {stores.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        <Field label="Size (optional)" name="size" placeholder="2 kg, 12 ct" />
        <Field
          label="Date"
          name="noted_on"
          type="date"
          defaultValue={today}
          required
        />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="on_sale" /> On sale
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="price_only" /> Just saw the price
        (didn&apos;t buy)
      </label>
      <Status state={state} />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Add price"}
      </Button>
    </form>
  );
}

export function LinkForm({ priceName }: { priceName: string }) {
  const [state, action, pending] = useActionState(addLink, {} as FormState);
  return (
    <form
      key={state.ok ? state.message : "form"}
      action={action}
      className="flex flex-col gap-2"
    >
      <input type="hidden" name="price_name" value={priceName} />
      <Label htmlFor="name">Also called (on lists and in recipes)</Label>
      <div className="flex gap-2">
        <Input id="name" name="name" maxLength={160} required />
        <Button type="submit" variant="outline" disabled={pending}>
          Link
        </Button>
      </div>
      <Status state={state} />
    </form>
  );
}

export function WatchItemForm() {
  const [state, action, pending] = useActionState(
    addWatchItem,
    {} as FormState,
  );
  return (
    <form
      key={state.ok ? state.message : "form"}
      action={action}
      className="flex flex-col gap-3"
    >
      <Field label="Watch an item" name="item_name" maxLength={160} required />
      <div className="grid grid-cols-[6rem_1fr] gap-3">
        <Field label="Usual qty" name="usual_quantity" type="number" min={1} />
        <Field label="Notes" name="notes" maxLength={500} />
      </div>
      <Status state={state} />
      <Button type="submit" disabled={pending}>
        Add to watch list
      </Button>
    </form>
  );
}

export function WatchLinkForm({ itemId }: { itemId: string }) {
  const [state, action, pending] = useActionState(
    addWatchLink,
    {} as FormState,
  );
  return (
    <form
      key={state.ok ? "added" : "form"}
      action={action}
      className="flex flex-col gap-1"
    >
      <input type="hidden" name="watch_item_id" value={itemId} />
      <div className="grid grid-cols-[6rem_1fr_auto] gap-2">
        <Input name="label" aria-label="Store name" placeholder="Store" />
        <Input
          name="url"
          type="url"
          aria-label="Web address"
          placeholder="https://…"
          required
        />
        <Button type="submit" variant="outline" disabled={pending}>
          Add
        </Button>
      </div>
      <Status state={state} />
    </form>
  );
}
