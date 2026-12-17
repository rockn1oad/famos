// Grocery spending for a budget cycle, read straight from the price book:
// logging a price IS recording the purchase. Ported from the old app
// (routes/budget.js). Pure, so it can be unit tested.
import { addDays, daysBetween } from "../dates.ts";
import { nameKey, unitPrice } from "../prices/price.ts";
import { cycleBounds } from "./plan.ts";

export type Purchase = {
  item_name: string;
  store: string;
  price: number;
  size: string | null;
  noted_on: string;
  category_key: string | null;
};

const cents = (n: number) => Math.round(n * 100) / 100;
const total = (ns: number[]) => cents(ns.reduce((a, n) => a + n, 0));

/** The cycle `back` cycles before the current one (0 = current). */
export function cycleAt(
  anchor: string,
  cycle: string,
  today: string,
  back: number,
) {
  const now = cycleBounds(anchor, cycle, today);
  const length = daysBetween(now.start, now.end) + 1;
  const start = addDays(now.start, -back * length);
  return { start, end: addDays(start, length - 1), length };
}

export const inRange = <T extends { noted_on: string }>(
  items: T[],
  range: { start: string; end: string },
) => items.filter((p) => p.noted_on >= range.start && p.noted_on <= range.end);

/**
 * Where one cycle stands. `purchases` must be only things actually bought
 * (not price_only). A finished cycle isn't projected.
 */
export function cycleSpend(
  purchases: Purchase[],
  range: { start: string; end: string; length: number },
  budget: { amount: number; goal: number },
  today: string,
) {
  const mine = inRange(purchases, range);
  const spent = total(mine.map((p) => p.price));
  const current = today >= range.start && today <= range.end;
  const elapsed = current ? daysBetween(range.start, today) + 1 : range.length;
  const projected = cents((spent / elapsed) * range.length);
  return {
    purchases: mine,
    spent,
    remaining: cents(budget.amount - spent),
    daysLeft: current ? range.length - elapsed : 0,
    projected,
    // Over this and the savings goal isn't met.
    shortfall: cents(Math.max(projected - (budget.amount - budget.goal), 0)),
  };
}

/** Spend per category key; null collects anything without a known one. */
export function byCategory(purchases: Purchase[], keys: string[]) {
  const sums = new Map<string | null, number>();
  for (const p of purchases) {
    const key =
      p.category_key && keys.includes(p.category_key) ? p.category_key : null;
    sums.set(key, cents((sums.get(key) ?? 0) + p.price));
  }
  return sums;
}

/**
 * Purchases that cost more per unit than the best price for the same item in
 * the same cycle, biggest difference first.
 */
export function overpaid(purchases: Purchase[]) {
  return purchases
    .map((p) => {
      const mine = unitPrice(p);
      const best = Math.min(
        ...purchases
          .filter((o) => nameKey(o.item_name) === nameKey(p.item_name))
          .map(unitPrice)
          .filter((u) => u.label === mine.label)
          .map((u) => u.value),
      );
      return { ...p, over: cents(p.price - p.price * (best / mine.value)) };
    })
    .filter((p) => p.over > 0)
    .sort((a, b) => b.over - a.over);
}
