// Goals and pocket money rules with no database in them, so they can be tested.
// The database does the real posting and paying (see the goals_money
// migration); this is only what the screens show.
import { addDays, dayOfWeek } from "../dates.ts";

export const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

export const TIMES = [
  { key: "morning", label: "Morning" },
  { key: "afternoon", label: "Afternoon" },
  { key: "evening", label: "Evening" },
  { key: null, label: "Anytime" },
] as const;

/** No days listed means every day. */
export function scheduledOn(days: string[] | null, date: string) {
  return !days?.length || days.includes(DAYS[dayOfWeek(date)]);
}

/** The days a goal can still be ticked, newest first: today and six before. */
export function tickableDays(today: string) {
  return Array.from({ length: 7 }, (_, i) => addDays(today, -i));
}

/** Whole months later; a day that month doesn't have becomes its last day. */
export function addMonths(date: string, months: number) {
  const [y, m, d] = date.split("-").map(Number);
  const last = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last)))
    .toISOString()
    .slice(0, 10);
}

/** What the next monthly interest will be, and when it lands. */
export function nextInterest(
  balance: number,
  annualRate: number,
  interestFrom: string,
  monthsPosted: number,
) {
  return {
    date: addMonths(interestFrom, monthsPosted + 1),
    amount: Math.round((Math.max(0, balance) * annualRate) / 12) / 100,
  };
}

export function sum(entries: { amount: number }[]) {
  return entries.reduce((c, e) => c + Math.round(e.amount * 100), 0) / 100;
}

export function dollars(amount: number) {
  return `${amount < 0 ? "-" : ""}$${Math.abs(amount).toFixed(2)}`;
}
