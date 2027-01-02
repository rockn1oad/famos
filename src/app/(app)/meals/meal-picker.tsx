"use client";

import { Pencil, Plus, X } from "lucide-react";
import {
  createContext,
  useContext,
  useState,
  useTransition,
  type ReactNode,
} from "react";

import { saveMeal } from "@/app/(app)/meals/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatDay } from "@/lib/dates";
import type { PlanSlot } from "@/lib/meals/slots";

export type PickerRecipe = {
  id: string;
  name: string;
  icon: string;
  meal_types: string[];
  photoUrl: string | null;
};

type Target = {
  date: string;
  slot: PlanSlot;
  recipeId: string | null;
  note: string;
  planned: boolean;
};

type Choice = "recipe" | "leftovers" | "eatout" | "clear";

const Picker = createContext<{
  open: (target: Target) => void;
  save: (target: Target, choice: Choice, recipeId?: string) => void;
  saving: boolean;
} | null>(null);

function usePicker() {
  const picker = useContext(Picker);
  if (!picker) throw new Error("MealPickerProvider is missing.");
  return picker;
}

/** One dialog of recipe pictures for the whole meal plan. */
export function MealPickerProvider({
  recipes,
  children,
}: {
  recipes: PickerRecipe[];
  children: ReactNode;
}) {
  const [target, setTarget] = useState<Target | null>(null);
  const [query, setQuery] = useState("");
  const [all, setAll] = useState(false);
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState("");
  const [saving, startSaving] = useTransition();

  function open(next: Target) {
    setQuery("");
    setAll(false);
    setNote(next.note);
    setProblem("");
    setTarget(next);
  }

  function save(to: Target, choice: Choice, recipeId?: string) {
    const data = new FormData();
    data.set("date", to.date);
    data.set("slot", to.slot);
    data.set("choice", choice);
    if (recipeId) data.set("recipeId", recipeId);
    data.set("note", target ? note : to.note);
    startSaving(async () => {
      try {
        await saveMeal(data);
        setTarget(null);
      } catch (error) {
        console.error(error);
        setProblem("Couldn't save that. Try again.");
      }
    });
  }

  const wanted = query.trim().toLowerCase();
  const shown = target
    ? recipes.filter((r) =>
        // Searching looks through everything.
        wanted
          ? r.name.toLowerCase().includes(wanted)
          : all || r.meal_types.includes(target.slot),
      )
    : [];

  return (
    <Picker.Provider value={{ open, save, saving }}>
      {children}
      <Dialog open={!!target} onOpenChange={(o) => !o && setTarget(null)}>
        {target && (
          <DialogContent className="flex h-[85dvh] flex-col gap-3 sm:max-w-4xl">
            <DialogHeader>
              <DialogTitle className="capitalize">
                {target.slot}, {formatDay(target.date)}
              </DialogTitle>
              <DialogDescription>Tap a recipe to plan it.</DialogDescription>
            </DialogHeader>
            <div className="flex gap-2">
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search recipes"
                aria-label="Search recipes"
                className="text-base"
              />
              <Button
                type="button"
                variant="secondary"
                aria-pressed={all}
                onClick={() => setAll((v) => !v)}
              >
                {all ? `Only ${target.slot}` : "Show all"}
              </Button>
            </div>
            {problem && (
              <p role="alert" className="text-sm text-destructive">
                {problem}
              </p>
            )}
            <div className="-mx-1 flex-1 overflow-y-auto p-1">
              {shown.length === 0 && (
                <p className="text-muted-foreground">No recipes match.</p>
              )}
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {shown.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => save(target, "recipe", r.id)}
                      aria-pressed={r.id === target.recipeId}
                      className="flex h-full w-full flex-col gap-1.5 rounded-xl border bg-card p-2 text-left aria-pressed:ring-2 aria-pressed:ring-primary"
                    >
                      <span className="flex aspect-4/3 w-full items-center justify-center overflow-hidden rounded-lg bg-muted text-4xl">
                        {r.photoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={r.photoUrl}
                            alt=""
                            loading="lazy"
                            className="size-full object-cover"
                          />
                        ) : (
                          r.icon
                        )}
                      </span>
                      <span className="text-sm leading-snug font-semibold">
                        {r.name}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t pt-3">
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={500}
                placeholder="Note (optional)"
                aria-label="Note"
                className="min-w-40 flex-1"
              />
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => save(target, "leftovers")}
              >
                Leftovers
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => save(target, "eatout")}
              >
                Eating out
              </Button>
              {target.planned && (
                <Button
                  type="button"
                  variant="destructive"
                  disabled={saving}
                  onClick={() => save(target, "clear")}
                >
                  Remove
                </Button>
              )}
            </div>
          </DialogContent>
        )}
      </Dialog>
    </Picker.Provider>
  );
}

/** "+ Add" in an empty slot. */
export function AddMeal({ date, slot }: { date: string; slot: PlanSlot }) {
  const { open } = usePicker();
  return (
    <button
      type="button"
      onClick={() =>
        open({ date, slot, recipeId: null, note: "", planned: false })
      }
      aria-label={`Add ${slot}, ${date}`}
      className="flex items-center gap-1 py-1 text-sm font-medium text-primary"
    >
      <Plus className="size-4" /> Add
    </button>
  );
}

type Planned = {
  date: string;
  slot: PlanSlot;
  recipeId: string | null;
  note: string | null;
};

const planned = (p: Planned): Target => ({
  ...p,
  note: p.note ?? "",
  planned: true,
});

export function ChangeMeal(meal: Planned) {
  const { open } = usePicker();
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="-mt-1 -mr-1 ml-auto size-7 shrink-0"
      aria-label={`Change ${meal.slot}, ${meal.date}`}
      onClick={() => open(planned(meal))}
    >
      <Pencil className="size-3.5" />
    </Button>
  );
}

/** The × on a planned meal: take it off the plan. */
export function RemoveMeal(meal: Planned) {
  const { save, saving } = usePicker();
  return (
    <Button
      type="button"
      variant="secondary"
      size="icon"
      disabled={saving}
      className="absolute top-1 right-1 size-7 rounded-full bg-background/90"
      aria-label={`Remove ${meal.slot}, ${meal.date}`}
      onClick={() => save(planned(meal), "clear")}
    >
      <X className="size-4" />
    </Button>
  );
}
