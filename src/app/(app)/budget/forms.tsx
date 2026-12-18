"use client";

import { useActionState, type ComponentProps } from "react";

import {
  addBill,
  changeAmount,
  saveBudget,
  saveCardBalance,
  saveTargets,
  type FormState,
} from "@/app/(app)/budget/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BILL_TYPES, CYCLES } from "@/lib/money/plan";

// TODO (UX): plain working starters.

const SELECT = "h-9 rounded-md border bg-transparent px-3 text-sm";

function Field({
  label,
  id,
  ...props
}: { label: string; id: string } & ComponentProps<typeof Input>) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} name={props.name ?? id} {...props} />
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

export function AmountForm({
  kind,
  id,
  current,
  today,
}: {
  kind: "bill" | "income";
  id: string;
  current: number;
  today: string;
}) {
  const [state, action, pending] = useActionState(
    changeAmount,
    {} as FormState,
  );
  return (
    <form action={action} className="flex flex-col gap-3 pt-3">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <div className="grid grid-cols-2 gap-3">
        <Field
          label={kind === "bill" ? "Monthly amount" : "Every two weeks"}
          id={`amount-${id}`}
          name="amount"
          type="number"
          step="0.01"
          min="0"
          inputMode="decimal"
          defaultValue={current}
          required
        />
        <Field
          label="From"
          id={`effective-${id}`}
          name="effective"
          type="date"
          defaultValue={today}
        />
      </div>
      <Field label="Note" id={`note-${id}`} name="note" maxLength={200} />
      <Button type="submit" size="sm" disabled={pending} className="self-start">
        Save amount
      </Button>
      <Status state={state} />
    </form>
  );
}

export function BillForm({ funds }: { funds: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(addBill, {} as FormState);
  return (
    <form
      key={state.ok ? state.message : "form"}
      action={action}
      className="flex flex-col gap-3 pt-3"
    >
      <Field label="Name" id="name" maxLength={120} required />
      <div className="grid grid-cols-2 gap-3">
        <Field
          label="Monthly amount"
          id="monthly"
          type="number"
          step="0.01"
          min="0"
          inputMode="decimal"
          required
        />
        <Field
          label="Due day (empty = none)"
          id="due_day"
          type="number"
          min="1"
          max="31"
          inputMode="numeric"
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="type">Type</Label>
        <select id="type" name="type" className={SELECT}>
          {BILL_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="fund_id">Paid from</Label>
        <select id="fund_id" name="fund_id" className={SELECT}>
          <option value="">No account</option>
          {funds.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </div>
      <Button type="submit" disabled={pending} className="self-start">
        Add bill
      </Button>
      <Status state={state} />
    </form>
  );
}

export function BudgetForm({
  settings,
}: {
  settings: {
    amount: number;
    goal: number;
    cycle: string;
    anchor_date: string;
  };
}) {
  const [state, action, pending] = useActionState(saveBudget, {} as FormState);
  return (
    <form
      key={`${settings.cycle}-${settings.anchor_date}`}
      action={action}
      className="flex flex-col gap-3"
    >
      <div className="grid grid-cols-2 gap-3">
        <Field
          label="Budget per cycle"
          id="amount"
          type="number"
          step="0.01"
          min="0.01"
          inputMode="decimal"
          defaultValue={settings.amount}
          required
        />
        <Field
          label="Hope to have left"
          id="goal"
          type="number"
          step="0.01"
          min="0"
          inputMode="decimal"
          defaultValue={settings.goal}
          required
        />
        <div className="flex flex-col gap-2">
          <Label htmlFor="cycle">Cycle</Label>
          <select
            id="cycle"
            name="cycle"
            defaultValue={settings.cycle}
            className={SELECT}
          >
            {CYCLES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <Field
          label="A day a cycle starts"
          id="anchor_date"
          type="date"
          defaultValue={settings.anchor_date}
          required
        />
      </div>
      <Button type="submit" disabled={pending} className="self-start">
        Save budget
      </Button>
      <Status state={state} />
    </form>
  );
}

export function TargetsForm({
  categories,
}: {
  categories: {
    id: string;
    icon: string;
    label: string;
    target_pct: number;
  }[];
}) {
  const [state, action, pending] = useActionState(saveTargets, {} as FormState);
  return (
    <form action={action} className="flex flex-col gap-3">
      {categories.map((c) => (
        <div key={c.id} className="flex items-center gap-3">
          <Label htmlFor={`target:${c.id}`} className="flex-1">
            {c.icon} {c.label}
          </Label>
          <Input
            id={`target:${c.id}`}
            name={`target:${c.id}`}
            type="number"
            step="0.01"
            min="0"
            max="100"
            inputMode="decimal"
            defaultValue={c.target_pct}
            className="w-24"
          />
          <span className="text-sm">%</span>
        </div>
      ))}
      <Button type="submit" disabled={pending} className="self-start">
        Save targets
      </Button>
      <Status state={state} />
    </form>
  );
}

export function CardBalanceForm() {
  const [state, action, pending] = useActionState(
    saveCardBalance,
    {} as FormState,
  );
  return (
    <form
      key={state.ok ? state.message : "form"}
      action={action}
      className="flex flex-col gap-2 pt-3"
    >
      <Field
        label="Owed on the card today"
        id="owed"
        type="number"
        step="0.01"
        inputMode="decimal"
        required
      />
      <Button type="submit" size="sm" disabled={pending} className="self-start">
        Save balance
      </Button>
      <Status state={state} />
    </form>
  );
}
