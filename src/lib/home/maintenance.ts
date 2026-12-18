// Maintenance due dates, with no database so they can be tested.
import { addDays, daysBetween } from "../dates.ts";

/** How close counts as "due soon". */
export const SOON_DAYS = 7;

export function dueStatus(nextDue: string | null, today: string) {
  if (!nextDue) return { status: "none" as const, days: null };
  const days = daysBetween(today, nextDue);
  const status =
    days < 0
      ? ("overdue" as const)
      : days <= SOON_DAYS
        ? ("soon" as const)
        : ("later" as const);
  return { status, days };
}

/** The dates a job gets once it's done. A one-off has no next time. */
export function doneOn(date: string, frequencyDays: number | null) {
  return {
    last_done: date,
    next_due: frequencyDays ? addDays(date, frequencyDays) : null,
  };
}

export function dueLabel(days: number) {
  if (days === 0) return "Due today";
  const n = Math.abs(days);
  const word = n === 1 ? "day" : "days";
  return days < 0 ? `${n} ${word} overdue` : `Due in ${n} ${word}`;
}
