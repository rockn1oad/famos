// Rules for the home overview, with no database so they can be tested.
import { addDays, daysBetween } from "../dates.ts";

const pad = (n: number) => String(n).padStart(2, "0");

/** The due day in a month, or that month's last day if it has no day 31. */
function dueIn(year: number, month: number, day: number) {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${pad(month)}-${pad(Math.min(day, last))}`;
}

/**
 * The next date a bill needs paying. A bill marked paid this calendar month
 * is next due next month; an unpaid one is due this month, and overdue if
 * that day has passed.
 */
export function nextBillDue(
  bill: { due_day: number; paid_on: string | null },
  today: string,
) {
  const [y, m] = today.split("-").map(Number);
  const paidThisMonth = bill.paid_on?.slice(0, 7) === today.slice(0, 7);
  const date = paidThisMonth
    ? dueIn(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1, bill.due_day)
    : dueIn(y, m, bill.due_day);
  const days = daysBetween(today, date);
  return { date, days, overdue: days < 0 };
}

/** "Today", "Tomorrow", "In 3 days", "2 days ago". */
export function relativeDay(days: number) {
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  return days > 0 ? `In ${days} days` : `${-days} days ago`;
}

/** A goal is done once any completion exists (minute goals: enough minutes). */
export function goalDone(
  goal: { target_minutes: number | null },
  completion: { minutes: number | null } | undefined,
) {
  if (!completion) return false;
  return goal.target_minutes != null
    ? (completion.minutes ?? 0) >= goal.target_minutes
    : true;
}

/** The week ahead, today included: where "this week" on the home page ends. */
export const weekAhead = (today: string) => addDays(today, 6);

/** Splits dated jobs into due today (or overdue) and the rest of the week. */
export function splitJobs<T extends { next_due: string | null }>(
  jobs: T[],
  today: string,
) {
  const end = weekAhead(today);
  const dated = jobs.filter((j) => j.next_due !== null && j.next_due <= end);
  return {
    today: dated.filter((j) => j.next_due! <= today),
    week: dated.filter((j) => j.next_due! > today),
  };
}
