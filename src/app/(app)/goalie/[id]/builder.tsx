"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";

import {
  addBlock,
  moveBlock,
  removeBlock,
  updateBlock,
  type FormState,
} from "@/app/(app)/goalie/actions";
import { FormDialog } from "@/app/(app)/goalie/form-dialog";
import { DrillForm } from "@/app/(app)/goalie/forms";
import { GoalieHelmet } from "@/components/goalie/goalie-helmet";
import { GOALIE, PracticeBar, TONE } from "@/components/goalie/practice-bar";
import { RinkDiagram } from "@/components/goalie/rink-diagram";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { clock, type Block } from "@/lib/coach/plan";

type Row = { block: Block; drillId: string; goalieDrillId: string | null };
type Drill = {
  id: string;
  name: string;
  focus: string | null;
  minutes: number;
  active: boolean;
};

const select = "h-9 rounded-md border bg-background px-2 text-sm";

/**
 * The practice itself: a bar showing how the time is spent, the blocks in
 * order (resize, reorder, goalie alternate), and a picker to add drills.
 */
export function Builder({
  sessionId,
  blocks: rows,
  drills,
}: {
  sessionId: string;
  blocks: Row[];
  drills: Drill[];
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();

  function run(action: () => Promise<FormState>) {
    start(async () => {
      const result = await action();
      setError(result.ok ? undefined : result.message);
    });
  }

  const blocks = rows.map((r) => r.block);
  const total = blocks.reduce((sum, b) => sum + b.minutes, 0);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-2 rounded-xl border bg-card p-4">
          {blocks.length > 0 ? (
            <PracticeBar blocks={blocks} />
          ) : (
            <p className="text-muted-foreground">
              Nothing in this practice yet. Add drills from the list.
            </p>
          )}
          <p className="flex justify-between text-sm text-muted-foreground">
            <span>0:00</span>
            <span>
              {total} min · {blocks.length}{" "}
              {blocks.length === 1 ? "block" : "blocks"}
            </span>
            <span>{clock(total * 60)}</span>
          </p>
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <ol className="flex flex-col gap-3">
          {rows.map(({ block: b, goalieDrillId }, i) => (
            <li
              key={b.id}
              className="flex flex-col gap-3 rounded-xl border bg-card p-4"
            >
              <div className="flex items-center gap-3">
                <span className="w-12 text-xl font-bold tabular-nums">
                  {clock(b.start * 60)}
                </span>
                <span className={`h-9 w-1.5 rounded-full ${TONE[b.tone]}`} />
                {b.diagram && (
                  <RinkDiagram
                    diagram={b.diagram}
                    label={`Diagram for ${b.name}`}
                    className="hidden w-32 shrink-0 rounded-md border sm:block"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{b.name}</p>
                  {b.focus && (
                    <p className="text-sm text-muted-foreground">{b.focus}</p>
                  )}
                </div>
                <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Input
                    key={`${b.id}:${b.minutes}`}
                    type="number"
                    min={1}
                    max={240}
                    defaultValue={b.minutes}
                    aria-label={`Minutes for ${b.name}`}
                    className="w-20"
                    onBlur={(e) => {
                      const minutes = Number(e.target.value);
                      if (minutes >= 1 && minutes !== b.minutes) {
                        run(() => updateBlock(b.id, { minutes }));
                      }
                    }}
                  />
                  min
                </label>
                <div className="flex">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    disabled={pending || i === 0}
                    aria-label={`Move ${b.name} earlier`}
                    onClick={() => run(() => moveBlock(b.id, -1))}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    disabled={pending || i === rows.length - 1}
                    aria-label={`Move ${b.name} later`}
                    onClick={() => run(() => moveBlock(b.id, 1))}
                  >
                    <ArrowDown />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    disabled={pending}
                    aria-label={`Remove ${b.name}`}
                    onClick={() => {
                      if (
                        window.confirm(`Remove ${b.name} from this practice?`)
                      )
                        run(() => removeBlock(b.id));
                    }}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>

              <div
                className={`flex flex-wrap items-center gap-3 rounded-lg p-2 ${
                  goalieDrillId ? "bg-[#fdf0e2]" : "bg-muted/50"
                }`}
              >
                <span
                  className={`h-7 w-1.5 rounded-full ${
                    goalieDrillId ? GOALIE : "bg-border"
                  }`}
                />
                <GoalieHelmet
                  className={`size-6 ${
                    goalieDrillId ? "text-[#c96a12]" : "text-muted-foreground"
                  }`}
                />
                <select
                  aria-label={`What the goalies do during ${b.name}`}
                  value={goalieDrillId ?? ""}
                  disabled={pending}
                  className={`${select} min-w-0 flex-1`}
                  onChange={(e) =>
                    run(() =>
                      updateBlock(b.id, {
                        goalie_drill_id: e.target.value || null,
                      }),
                    )
                  }
                >
                  <option value="">Goalies: same as the team</option>
                  {drills
                    .filter((d) => d.active || d.id === goalieDrillId)
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        Goalies: {d.name}
                      </option>
                    ))}
                </select>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <Picker
        drills={drills.filter((d) => d.active)}
        pending={pending}
        onAdd={(drillId) => run(() => addBlock(sessionId, drillId))}
      />
    </div>
  );
}

function Picker({
  drills,
  pending,
  onAdd,
}: {
  drills: Drill[];
  pending: boolean;
  onAdd: (drillId: string) => void;
}) {
  const [q, setQ] = useState("");
  const [focus, setFocus] = useState<string | null>(null);
  const focuses = [
    ...new Set(drills.map((d) => d.focus).filter(Boolean)),
  ] as string[];
  const shown = drills.filter(
    (d) =>
      (!focus || d.focus === focus) &&
      d.name.toLowerCase().includes(q.trim().toLowerCase()),
  );

  return (
    <aside className="flex h-fit flex-col gap-3 rounded-xl border bg-card p-4 lg:sticky lg:top-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Add a drill</h2>
        <FormDialog title="New drill" label="New drill" variant="outline" wide>
          <DrillForm />
        </FormDialog>
      </div>
      <Input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search drills"
        aria-label="Search drills"
      />
      <div className="flex flex-wrap gap-1.5">
        {[null, ...focuses].map((f) => (
          <Button
            key={f ?? "all"}
            type="button"
            size="sm"
            variant={focus === f ? "default" : "outline"}
            onClick={() => setFocus(f)}
          >
            {f ?? "All"}
          </Button>
        ))}
      </div>
      <ul className="flex max-h-[28rem] flex-col gap-1 overflow-y-auto">
        {shown.map((d) => (
          <li key={d.id}>
            <button
              type="button"
              disabled={pending}
              onClick={() => onAdd(d.id)}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-accent disabled:opacity-50"
            >
              <Plus className="size-4 shrink-0 text-muted-foreground" />
              <span className="flex-1">
                <span className="block font-medium">{d.name}</span>
                {d.focus && (
                  <span className="block text-sm text-muted-foreground">
                    {d.focus}
                  </span>
                )}
              </span>
              <span className="text-sm text-muted-foreground">
                {d.minutes} min
              </span>
            </button>
          </li>
        ))}
        {shown.length === 0 && (
          <li className="p-2 text-sm text-muted-foreground">
            No drills match. Use “New drill” to make one.
          </li>
        )}
      </ul>
    </aside>
  );
}
