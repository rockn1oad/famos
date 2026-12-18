export const PRIORITIES = ["urgent", "high", "medium", "low"] as const;
export const KINDS = ["blocker", "issue", "buy", "idea"] as const;
export const STAGES = ["Plan", "Prep", "Build", "Finish"] as const;
export const DIY = ["DIY", "Hire", "Either"] as const;

export const PHASES: Record<number, string> = {
  1: "Assess & urgent",
  2: "Envelope & structure",
  3: "Core systems",
  4: "Outdoor build",
  5: "Interior reno",
  6: "Finishes & extras",
};

export const KIND_LABELS: Record<(typeof KINDS)[number], string> = {
  blocker: "Blocker",
  issue: "Issue",
  buy: "To buy",
  idea: "Idea",
};

export type Step = {
  done: boolean;
  cost_low: number | null;
  cost_high: number | null;
};

/** Progress and the ballpark estimate. A step with no numbers needs a quote. */
export function summarize(steps: Step[]) {
  const done = steps.filter((s) => s.done).length;
  return {
    done,
    total: steps.length,
    pct: steps.length ? Math.round((done / steps.length) * 100) : 0,
    low: steps.reduce((sum, s) => sum + (s.cost_low ?? 0), 0),
    high: steps.reduce((sum, s) => sum + (s.cost_high ?? 0), 0),
    quotes: steps.filter((s) => s.cost_low == null && s.cost_high == null)
      .length,
  };
}

export const money = (n: number) => `$${Math.round(n).toLocaleString("en-CA")}`;

/** One step's cost, as text. */
export function costLabel(low: number | null, high: number | null): string {
  if (low == null && high == null) return "needs a quote";
  if (low == null || high == null || low === high) {
    return money((low ?? high)!);
  }
  return `${money(low)}–${money(high)}`;
}

/** Where a step goes when added or skipped: after everything else. */
export const lastPlace = (orders: number[]) => Math.max(-1, ...orders) + 1;
