// Sinking fund math, ported from the old app (routes/finance.js). Pure, so it
// can be unit tested.
import { addDays } from "../dates.ts";

export type FundItem = {
  id: string;
  name: string;
  amount: number;
  /** The next time it's due. */
  due_date: string | null;
  paid_on: string | null;
  when_label: string | null;
};

export type Inflow = {
  source_name: string;
  amount: number;
  frequency: string;
  anchor_date: string;
};

/** Whole months from a date, clamped to the end of a shorter month. */
export function addMonths(date: string, months: number) {
  const [y, m, d] = date.split("-").map(Number);
  const last = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last)))
    .toISOString()
    .slice(0, 10);
}

/** Paid for this season: until six months before it's due again. */
export function isItemPaid(
  item: Pick<FundItem, "paid_on" | "due_date">,
  today: string,
) {
  return (
    item.paid_on !== null &&
    (item.due_date === null || today < addMonths(item.due_date, -6))
  );
}

export type Step = { date: string; amount: number; balanceAfter: number };

/**
 * Walk the balance forward through every expected deposit and dated item, and
 * note the first day it would go below zero. Needs both a deposit schedule
 * and a dated item; otherwise null.
 */
export function projectFund(
  saved: number,
  items: FundItem[],
  inflows: Inflow[],
  today: string,
) {
  const dated = items.filter((i) => i.due_date);
  if (!dated.length || !inflows.length) return null;

  // Anything unpaid past its date is due now, not in the past.
  const due = (date: string) => (date < today ? today : date);
  const events = dated.map((i) => ({
    date: due(i.due_date!),
    amount: -i.amount,
  }));
  const horizon = events.reduce(
    (max, e) => (e.date > max ? e.date : max),
    today,
  );

  for (const inflow of inflows) {
    // One-time money still expected counts once, even if its date slipped.
    if (inflow.frequency === "once") {
      events.push({ date: due(inflow.anchor_date), amount: inflow.amount });
      continue;
    }
    const next = (d: string) =>
      inflow.frequency === "monthly" ? addMonths(d, 1) : addDays(d, 14);
    let date = inflow.anchor_date;
    while (date < today) date = next(date);
    for (; date <= horizon; date = next(date))
      events.push({ date, amount: inflow.amount });
  }
  // Same day: money in before money out.
  events.sort((a, b) => a.date.localeCompare(b.date) || b.amount - a.amount);

  let balance = saved;
  let lowest = saved;
  let negativeDate: string | null = null;
  const steps: Step[] = events.map((e) => {
    balance = Math.round((balance + e.amount) * 100) / 100;
    lowest = Math.min(lowest, balance);
    if (balance < 0) negativeDate ??= e.date;
    return { ...e, balanceAfter: balance };
  });
  return { steps, negativeDate, shortfall: lowest < 0 ? -lowest : 0 };
}

/** What the fund holds going into a due date, and after paying that day. */
export function onDay(saved: number, steps: Step[], date: string) {
  const first = steps.findIndex((s) => s.date === date && s.amount < 0);
  if (first === -1) return null;
  const same = steps.filter((s) => s.date === date);
  return {
    before: first > 0 ? steps[first - 1].balanceAfter : saved,
    after: same[same.length - 1].balanceAfter,
  };
}

/**
 * For funds without a projection: unpaid items whose "when" text names this
 * month or next.
 */
export function dueSoon(saved: number, items: FundItem[], today: string) {
  const names = [0, 1].map((ahead) =>
    new Intl.DateTimeFormat("en-US", {
      month: "short",
      timeZone: "UTC",
    }).format(
      new Date(`${addMonths(`${today.slice(0, 7)}-01`, ahead)}T00:00:00Z`),
    ),
  );
  const soon = items.filter(
    (i) =>
      !isItemPaid(i, today) && names.some((m) => i.when_label?.includes(m)),
  );
  if (!soon.length) return null;
  const total = soon.reduce((a, i) => a + i.amount, 0);
  return { count: soon.length, total, short: Math.max(0, total - saved) };
}

/** Months until a savings goal at the current rate; null if never. */
export function monthsToGoal(saved: number, goal: number, monthly: number) {
  if (saved >= goal) return 0;
  return monthly > 0 ? Math.ceil((goal - saved) / monthly) : null;
}
