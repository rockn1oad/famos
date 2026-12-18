"use client";

import { startTransition, useActionState } from "react";

import {
  addExpense,
  addIssue,
  saveProject,
  saveStep,
  type FormState,
} from "@/app/(app)/renovations/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DIY,
  KIND_LABELS,
  KINDS,
  PHASES,
  PRIORITIES,
  STAGES,
} from "@/lib/home/renovations";

// TODO (UX): plain working starters.

const SELECT = "h-9 rounded-md border bg-background px-2 text-sm";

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

/**
 * useActionState for forms with typed fields. React 19 resets a form after its
 * action even when the save is refused (facebook/react#29034), so submit from
 * onSubmit instead. `saves` is used as a key to clear "add" forms on success.
 */
function useForm(
  save: (prev: FormState, data: FormData) => Promise<FormState>,
) {
  const [state, action, pending] = useActionState(
    async (prev: FormState & { saves: number }, data: FormData) => {
      const next = await save(prev, data);
      return { ...next, saves: prev.saves + (next?.ok ? 1 : 0) };
    },
    { saves: 0 } as FormState & { saves: number },
  );
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => action(data));
  };
  return [state, { action, onSubmit }, pending] as const;
}

/** A one-button form, for ticking, skipping, resolving and deleting. */
export function ActionButton({
  action,
  values,
  children,
  label,
}: {
  action: (prev: FormState, data: FormData) => Promise<FormState>;
  values: Record<string, string>;
  children: React.ReactNode;
  label?: string;
}) {
  const [state, run, pending] = useActionState(action, {} as FormState);
  return (
    <form action={run} className="inline-flex items-center gap-2">
      {Object.entries(values).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <Button
        type="submit"
        size="sm"
        variant="outline"
        disabled={pending}
        aria-label={label}
      >
        {children}
      </Button>
      {state.message && !state.ok && <Status state={state} />}
    </form>
  );
}

export type ProjectValues = {
  id: string;
  name: string;
  icon: string;
  area: string | null;
  location: string | null;
  priority: string;
  phase: number | null;
  tags: string[];
  description: string | null;
  budget: number | null;
  active: boolean;
};

function field(uid: string, name: string, label: string, props: object) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={`${name}-${uid}`}>{label}</Label>
      <Input id={`${name}-${uid}`} name={name} {...props} />
    </div>
  );
}

function choice(
  uid: string,
  name: string,
  label: string,
  value: string,
  options: (readonly [string, string])[],
) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={`${name}-${uid}`}>{label}</Label>
      <select
        id={`${name}-${uid}`}
        name={name}
        defaultValue={value}
        className={SELECT}
      >
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </div>
  );
}

function area(uid: string, name: string, label: string, value: string) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={`${name}-${uid}`}>{label}</Label>
      <textarea
        id={`${name}-${uid}`}
        name={name}
        defaultValue={value}
        maxLength={10_000}
        rows={3}
        className="rounded-md border bg-background p-2 text-sm"
      />
    </div>
  );
}

const same = (values: readonly string[]) => values.map((v) => [v, v] as const);
const PHASE_OPTIONS = [
  ["", "—"] as const,
  ...Object.entries(PHASES).map(([n, p]) => [n, `${n}. ${p}`] as const),
];

export function ProjectForm({
  project: p,
  areas,
}: {
  project?: ProjectValues;
  areas: string[];
}) {
  const [state, submit, pending] = useForm(saveProject);
  const uid = p?.id ?? "new";
  return (
    <form
      key={p ? JSON.stringify(p) : state.saves}
      {...submit}
      className="flex flex-col gap-3 pt-3"
    >
      {p && <input type="hidden" name="id" value={p.id} />}
      {field(uid, "name", "Project", {
        defaultValue: p?.name,
        maxLength: 200,
        required: true,
      })}
      <div className="grid grid-cols-2 gap-3">
        {field(uid, "icon", "Icon", { defaultValue: p?.icon, maxLength: 16 })}
        {choice(
          uid,
          "priority",
          "Priority",
          p?.priority ?? "medium",
          same(PRIORITIES),
        )}
        {field(uid, "area", "Area", {
          defaultValue: p?.area ?? "",
          maxLength: 60,
          list: `areas-${uid}`,
        })}
        <datalist id={`areas-${uid}`}>
          {areas.map((a) => (
            <option key={a} value={a} />
          ))}
        </datalist>
        {field(uid, "location", "Where", {
          defaultValue: p?.location ?? "",
          maxLength: 120,
        })}
        {choice(uid, "phase", "Phase", String(p?.phase ?? ""), PHASE_OPTIONS)}
        {field(uid, "budget", "Budget ($)", {
          type: "number",
          min: 0.01,
          step: "0.01",
          defaultValue: p?.budget ?? "",
        })}
      </div>
      {field(uid, "tags", "Tags, separated by commas", {
        defaultValue: p?.tags.join(", ") ?? "",
        maxLength: 500,
      })}
      {area(uid, "description", "Description", p?.description ?? "")}
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="active"
          defaultChecked={p?.active ?? true}
        />
        In use (untick to archive)
      </label>
      <Button type="submit" disabled={pending} className="self-start">
        {p ? "Save project" : "Add project"}
      </Button>
      <Status state={state} />
    </form>
  );
}

export type StepValues = {
  id: string;
  name: string;
  stage: string;
  priority: string;
  system: string | null;
  diy_hire: string | null;
  phase: number | null;
  cost_low: number | null;
  cost_high: number | null;
  cost_note: string | null;
  notes: string | null;
};

export function StepForm({
  projectId,
  step: s,
}: {
  projectId: string;
  step?: StepValues;
}) {
  const [state, submit, pending] = useForm(saveStep);
  const uid = s?.id ?? "new";
  const cost = (value: number | null | undefined) => ({
    type: "number",
    min: 0,
    step: "0.01",
    defaultValue: value ?? "",
  });
  return (
    <form
      key={s ? JSON.stringify(s) : state.saves}
      {...submit}
      className="flex flex-col gap-3 pt-3"
    >
      <input type="hidden" name="project_id" value={projectId} />
      {s && <input type="hidden" name="id" value={s.id} />}
      {field(uid, "name", "Step", {
        defaultValue: s?.name,
        maxLength: 200,
        required: true,
      })}
      <div className="grid grid-cols-2 gap-3">
        {choice(uid, "stage", "Stage", s?.stage ?? "Build", same(STAGES))}
        {choice(
          uid,
          "priority",
          "Priority",
          s?.priority ?? "medium",
          same(PRIORITIES),
        )}
        {choice(uid, "diy_hire", "DIY or hire", s?.diy_hire ?? "", [
          ["", "—"] as const,
          ...same(DIY),
        ])}
        {choice(uid, "phase", "Phase", String(s?.phase ?? ""), PHASE_OPTIONS)}
        {field(uid, "system", "Trade", {
          defaultValue: s?.system ?? "",
          maxLength: 60,
        })}
        {field(uid, "cost_note", "Cost note", {
          defaultValue: s?.cost_note ?? "",
          maxLength: 200,
        })}
        {field(uid, "cost_low", "Cost from ($)", cost(s?.cost_low))}
        {field(uid, "cost_high", "Cost to ($)", cost(s?.cost_high))}
      </div>
      {area(uid, "notes", "Notes", s?.notes ?? "")}
      <Button type="submit" disabled={pending} className="self-start">
        {s ? "Save step" : "Add step"}
      </Button>
      <Status state={state} />
    </form>
  );
}

export function IssueForm({ projectId }: { projectId: string }) {
  const [state, submit, pending] = useForm(addIssue);
  return (
    <form
      key={state.saves}
      {...submit}
      className="flex flex-wrap items-center gap-2"
    >
      <input type="hidden" name="project_id" value={projectId} />
      <select name="kind" aria-label="Kind" className={SELECT}>
        {KINDS.map((k) => (
          <option key={k} value={k}>
            {KIND_LABELS[k]}
          </option>
        ))}
      </select>
      <Input
        name="body"
        aria-label="What did you run into?"
        placeholder="What did you run into?"
        maxLength={2000}
        required
        className="min-w-40 flex-1"
      />
      <Button type="submit" size="sm" disabled={pending}>
        Log it
      </Button>
      <Status state={state} />
    </form>
  );
}

export function ExpenseForm({ projectId }: { projectId: string }) {
  const [state, submit, pending] = useForm(addExpense);
  return (
    <form
      key={state.saves}
      {...submit}
      className="flex flex-wrap items-center gap-2"
    >
      <input type="hidden" name="project_id" value={projectId} />
      <Input
        name="amount"
        type="number"
        min={0.01}
        step="0.01"
        aria-label="Amount spent"
        placeholder="$"
        required
        className="w-28"
      />
      <Input
        name="note"
        aria-label="On what"
        placeholder="On what"
        maxLength={500}
        className="min-w-40 flex-1"
      />
      <Button type="submit" size="sm" disabled={pending}>
        Add
      </Button>
      <Status state={state} />
    </form>
  );
}
