// Calendar arithmetic with no database in it, so it can be tested.
import { addDays } from "../dates.ts";

export const KINDS = [
  { key: "vacation", label: "Vacation", icon: "🏖" },
  { key: "sports", label: "Kids sports", icon: "🏒" },
  { key: "clinic", label: "Goalie clinic", icon: "🥅" },
  { key: "playdate", label: "Playdate", icon: "🧸" },
  { key: "away", label: "Night away", icon: "🌙" },
] as const;

export type Timing = {
  start_time: string | null;
  arrive_early_min: number | null;
  arrive_early_max: number | null;
  travel_min: number | null;
  travel_max: number | null;
};

export type EventLike = Timing & {
  id: string;
  kind: string;
  start_date: string;
  end_date: string;
  who: string[];
};

const minutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

/** "6:05 PM" from minutes since midnight (or a "18:05" time). */
export function clock(value: number | string) {
  const total = typeof value === "string" ? minutes(value) : value;
  const m = ((total % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

const range = (a: number | null, b: number | null) => {
  const low = a ?? b;
  const high = b ?? a;
  return low === null || high === null ? null : { low, high };
};

/**
 * When to be there and when to leave. "Leave by" is the cautious one: at least
 * the smaller arrive-early time, even if the drive takes its slowest.
 */
export function gettingThere(event: Timing) {
  const early = range(event.arrive_early_min, event.arrive_early_max);
  const drive = range(event.travel_min, event.travel_max);
  const start = event.start_time ? minutes(event.start_time) : null;
  return {
    arrive:
      start !== null && early
        ? { from: start - early.high, to: start - early.low }
        : null,
    leaveBy:
      start !== null && early && drive ? start - early.low - drive.high : null,
    drive,
  };
}

/** The usual window around a saved place's drive time. */
export function driveWindow(driveMinutes: number) {
  return {
    min: Math.max(1, Math.round(driveMinutes * 0.9)),
    max: Math.round(driveMinutes * 1.2),
  };
}

export const onDay = (e: { start_date: string; end_date: string }, d: string) =>
  e.start_date <= d && d <= e.end_date;

/** Every day from one date to another, both included. */
export function daysFrom(first: string, last: string) {
  const days = [];
  for (let d = first; d <= last; d = addDays(d, 1)) days.push(d);
  return days;
}

/**
 * A goalie clinic is optional, so say when it lands on something else for the
 * same person. With times on both, assume an hour each: overlapping is a
 * clash, under 90 minutes apart is tight.
 */
export function clashes<T extends EventLike>(event: T, all: T[]) {
  type Clash = { other: T; level: "clash" | "tight" | "same day" };
  return all.flatMap((other): Clash[] => {
    if (
      other.id === event.id ||
      (event.kind === "clinic") === (other.kind === "clinic") ||
      other.start_date > event.end_date ||
      other.end_date < event.start_date ||
      !other.who.some((w) => event.who.includes(w))
    ) {
      return [];
    }
    if (
      !event.start_time ||
      !other.start_time ||
      other.start_date !== event.start_date
    ) {
      return [{ other, level: "same day" }];
    }
    const [a, b] = [minutes(event.start_time), minutes(other.start_time)].sort(
      (x, y) => x - y,
    );
    const gap = b - (a + 60);
    if (gap < 0) return [{ other, level: "clash" }];
    return gap < 90 ? [{ other, level: "tight" as const }] : [];
  });
}
