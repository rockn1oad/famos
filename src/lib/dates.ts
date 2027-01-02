/**
 * Calendar dates as "YYYY-MM-DD" text, always in the family's time zone.
 * Never use the server clock's date: Vercel runs in UTC, so after about 8 pm
 * in Moncton "today" would already be tomorrow.
 */

export const FAMILY_TIME_ZONE = "America/Moncton";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Today in Moncton. */
export function today(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: FAMILY_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** True for a real calendar date ("2026-02-30" is not). */
export function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !DATE.test(value)) return false;
  return addDays(value, 0) === value;
}

/** Date arithmetic on plain dates (done in UTC, so no daylight-saving drift). */
export function addDays(date: string, days: number) {
  const [y, m, d] = date.split("-").map(Number);
  const result = new Date(Date.UTC(y, m - 1, d + days));
  return result.toISOString().slice(0, 10);
}

/** 0 = Sunday ... 6 = Saturday. */
export function dayOfWeek(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** The Sunday on or before a date (the old app's weeks start on Sunday). */
export function weekStart(date: string) {
  return addDays(date, -dayOfWeek(date));
}

/** "Mon, Dec 14" */
export function formatDay(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** "18:30:00" or "18:30" -> "6:30 PM". */
export function formatTime(time: string) {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** "Tuesday, December 8" */
export function formatDayLong(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** "Dec 6 – 19, 2026", or "Nov 29 – Dec 12, 2026" across months. */
export function formatRange(from: string, to: string) {
  const [, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  const month = (m: number) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "UTC",
      month: "short",
    }).format(new Date(Date.UTC(2000, m - 1, 1)));
  const start = `${month(fm)} ${fd}`;
  const end = fm === tm ? `${td}` : `${month(tm)} ${td}`;
  return `${start} – ${end}, ${ty}`;
}

/** The Moncton calendar date of a timestamp (e.g. a row's updated_at). */
export function dateOf(timestamp: string) {
  return today(new Date(timestamp));
}

/** Whole days from one date to a later one. */
export function daysBetween(from: string, to: string) {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  return Math.round(
    (Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000,
  );
}
