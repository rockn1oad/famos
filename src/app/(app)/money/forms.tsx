"use client";

import { useActionState } from "react";

import {
  changeMoney,
  moveJob,
  saveJob,
  type FormState,
} from "@/app/(app)/money/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// TODO (UX): plain working starters.

const select = "h-9 rounded-md border bg-background px-2 text-sm";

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

export function MoneyForm({
  person,
  parent,
}: {
  person: string;
  parent: boolean;
}) {
  const [state, action, pending] = useActionState(changeMoney, {} as FormState);
  return (
    <div className="flex flex-col gap-2">
      <form action={action} className="flex flex-col gap-2">
        <input type="hidden" name="person" value={person} />
        <div className="flex flex-wrap gap-2">
          <select name="what" aria-label="What to do" className={select}>
            <option value="save">Move to savings</option>
            <option value="spend">Move to spending</option>
            {parent && (
              <>
                <option value="adjust">Add to spending (− takes away)</option>
                <option value="deposit">Deposit to savings</option>
                <option value="balance">Set savings balance to</option>
                <option value="rate">Set interest rate (% a year)</option>
              </>
            )}
          </select>
          <Input
            name="amount"
            type="number"
            step="0.01"
            inputMode="decimal"
            placeholder="Amount"
            aria-label="Amount"
            className="w-28"
            required
          />
          <Input
            name="note"
            placeholder="Note"
            aria-label="Note"
            maxLength={200}
            className="w-40"
          />
          <Button type="submit" disabled={pending}>
            Go
          </Button>
        </div>
      </form>
      {parent && (
        <form action={action}>
          <input type="hidden" name="person" value={person} />
          <input type="hidden" name="what" value="payout" />
          <Button type="submit" variant="outline" size="sm" disabled={pending}>
            Paid out in cash
          </Button>
        </form>
      )}
      <Status state={state} />
    </div>
  );
}

export function JobSteps({
  job,
  steps,
}: {
  job: string;
  steps: { step: string; label: string }[];
}) {
  const [state, action, pending] = useActionState(moveJob, {} as FormState);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="job" value={job} />
      {steps.some((s) => s.step === "return") && (
        <Input
          name="note"
          placeholder="Note if sending back"
          aria-label="Note"
          maxLength={200}
          className="w-48"
        />
      )}
      {steps.map((s) => (
        <Button
          key={s.step}
          type="submit"
          size="sm"
          name="step"
          value={s.step}
          disabled={pending}
        >
          {s.label}
        </Button>
      ))}
      <Status state={state} />
    </form>
  );
}

export type JobValues = {
  id: string;
  name: string;
  icon: string;
  pay: number;
  time_estimate: string | null;
  visible_to: string | null;
  repeatable: boolean;
  active: boolean;
};

export function JobForm({
  job: j,
  kids,
}: {
  job?: JobValues;
  kids: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(
    async (prev: FormState & { added?: number }, formData: FormData) => {
      const next = await saveJob(prev, formData);
      return { ...next, added: (prev.added ?? 0) + (next.ok && !j ? 1 : 0) };
    },
    {} as FormState & { added?: number },
  );
  const id = (field: string) => `${field}-${j?.id ?? "new"}`;
  const field = (name: string, label: string, props: object) => (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id(name)}>{label}</Label>
      <Input id={id(name)} name={name} {...props} />
    </div>
  );
  return (
    <form
      key={j ? JSON.stringify(j) : state.added}
      action={action}
      className="flex flex-col gap-3 pt-3"
    >
      {j && <input type="hidden" name="id" value={j.id} />}
      {field("name", "Job", {
        defaultValue: j?.name,
        maxLength: 200,
        required: true,
      })}
      <div className="grid grid-cols-2 gap-3">
        {field("pay", "Pays ($)", {
          type: "number",
          step: "0.01",
          min: 0.01,
          defaultValue: j?.pay,
          required: true,
        })}
        {field("time_estimate", "About how long", {
          defaultValue: j?.time_estimate ?? "",
          maxLength: 60,
        })}
        {field("icon", "Icon", { defaultValue: j?.icon, maxLength: 16 })}
        <div className="flex flex-col gap-1">
          <Label htmlFor={id("visible_to")}>For</Label>
          <select
            id={id("visible_to")}
            name="visible_to"
            defaultValue={j?.visible_to ?? ""}
            className={select}
          >
            <option value="">Any kid</option>
            {kids.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="repeatable"
          defaultChecked={j?.repeatable}
        />
        Can be done again
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="active"
          defaultChecked={j?.active ?? true}
        />
        In use (untick to archive)
      </label>
      <Button type="submit" disabled={pending} className="self-start">
        {j ? "Save" : "Add job"}
      </Button>
      <Status state={state} />
    </form>
  );
}
