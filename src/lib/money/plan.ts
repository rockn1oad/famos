// The money math, kept free of imports from the app so it can be unit tested.
import { addDays, daysBetween } from "../dates.ts";

export const BILL_TYPES = [
  "bill",
  "loan",
  "savings",
  "emergency",
  "variable",
] as const;
export type BillType = (typeof BILL_TYPES)[number];

export const CYCLES = ["1 week", "2 weeks", "Monthly"] as const;
export type Cycle = (typeof CYCLES)[number];

const cents = (n: number) => Math.round(n * 100) / 100;

/** Two-week pay as a monthly amount (26 pays a year). */
export const monthlyPay = (biweekly: number) => cents((biweekly * 26) / 12);

/** Where a month's take-home goes, the same split the old app showed. */
export function monthlyPlan(
  incomes: { biweekly: number }[],
  bills: { type: string; monthly: number }[],
  funds: { monthly: number }[],
) {
  const sum = (ns: number[]) => cents(ns.reduce((a, n) => a + n, 0));
  const ofType = (...types: BillType[]) =>
    sum(
      bills
        .filter((b) => types.includes(b.type as BillType))
        .map((b) => b.monthly),
    );

  const income = monthlyPay(sum(incomes.map((i) => i.biweekly)));
  const fixed = ofType("bill", "loan");
  const variable = ofType("variable");
  const savings = ofType("savings", "emergency");
  const setAside = sum(funds.map((f) => f.monthly));
  const left = cents(income - fixed - variable - savings - setAside);
  return { income, fixed, variable, savings, setAside, left };
}

/** A bill counts as paid for the calendar month it was marked paid in. */
export function isPaid(paidOn: string | null, today: string) {
  return paidOn !== null && paidOn.slice(0, 7) >= today.slice(0, 7);
}

/**
 * The grocery budget cycle containing `today`: fixed-length windows counted
 * from the anchor day, in both directions. "Monthly" is a rolling 30 days.
 */
export function cycleBounds(anchor: string, cycle: string, today: string) {
  const length = cycle === "1 week" ? 7 : cycle === "Monthly" ? 30 : 14;
  const cycles = Math.floor(daysBetween(anchor, today) / length);
  const start = addDays(anchor, cycles * length);
  return { start, end: addDays(start, length - 1) };
}
