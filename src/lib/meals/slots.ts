/** Meal slots and plan specials. Plain constants, safe for client code. */

export const PLAN_SLOTS = ["lunch", "dinner"] as const;
export type PlanSlot = (typeof PLAN_SLOTS)[number];

export const LOG_SLOTS = ["breakfast", "lunch", "dinner", "snack"] as const;
export type LogSlot = (typeof LOG_SLOTS)[number];

export const SPECIAL_LABELS = {
  leftovers: "Leftovers",
  eatout: "Eating out",
} as const;
