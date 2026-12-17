/**
 * Exercise rules on the device: what's saved, the changes waiting to be sent,
 * and how a change alters the saved copy. The database functions apply the
 * same rules (supabase/migrations/*_exercises.sql). Pure, so it can be unit
 * tested.
 */
import { addDays, dayOfWeek } from "../dates.ts";

export type Person = { id: string; name: string };
export type Category = { key: string; label: string; icon: string };
export type Exercise = {
  id: string;
  name: string;
  icon: string;
  default_minutes: number;
  unit_label: string;
  difficulty: string;
  track_type: string;
  base_target: number;
  categories: string[];
  description: string;
  video_url: string | null;
};
export type Assignment = { exercise_id: string; profile_id: string };
export type Setting = {
  profile_id: string;
  exercise_id: string;
  minutes: number | null;
  target: number | null;
};
export type Log = {
  id: string;
  profile_id: string;
  exercise_id: string;
  amount: number | null;
  minutes_earned: number;
  log_date: string;
  logged_at: string;
  target_before: number | null;
  target_after: number | null;
};
export type ScreenTime = {
  profile_id: string;
  minutes: number;
  best_streak: number;
};

export type WorkoutStep = {
  id: string;
  exercise_id: string;
  target: number | null;
  block: string | null;
  detail: string | null;
};
export type Workout = {
  id: string;
  name: string;
  icon: string;
  notes: string | null;
  specialty_label: string | null;
  shared: boolean;
  steps: WorkoutStep[];
};
export type Slot = { workout_id: string; profile_id: string; day: string };

export type Snapshot = {
  /** When it was fetched (ISO). */
  at: string;
  isParent: boolean;
  people: Person[];
  categories: Category[];
  exercises: Exercise[];
  assignments: Assignment[];
  settings: Setting[];
  logs: Log[];
  screen: ScreenTime[];
  // Missing from copies saved before workouts existed.
  workouts?: Workout[];
  plan?: Slot[];
  everyone?: Person[];
};

export type Change =
  | {
      type: "log";
      id: string;
      person: string;
      exercise: string;
      amount: number;
      date: string;
      at: string;
      /** Set when ticked from a workout. */
      workout?: string;
    }
  | { type: "undo"; id: string };

export type Pending = Change & { opId: string };

const cents = (n: number) => Math.round(n * 100) / 100;
const MULTIPLIER: Record<string, number> = { easy: 1, medium: 2, hard: 3 };
export const MILESTONES = [3, 7, 14, 30, 60, 100, 365];

/** What this person can do: exercises with no assignments are for everyone. */
export function exercisesFor(list: Snapshot, person: string) {
  return list.exercises.filter((e) => {
    const assigned = list.assignments.filter((a) => a.exercise_id === e.id);
    return !assigned.length || assigned.some((a) => a.profile_id === person);
  });
}

const settingFor = (list: Snapshot, person: string, exercise: string) =>
  list.settings.find(
    (s) => s.profile_id === person && s.exercise_id === exercise,
  );

export const targetFor = (list: Snapshot, person: string, e: Exercise) =>
  settingFor(list, person, e.id)?.target ?? e.base_target;

export const minutesFor = (list: Snapshot, person: string, e: Exercise) =>
  cents(
    (settingFor(list, person, e.id)?.minutes ?? e.default_minutes) *
      (MULTIPLIER[e.difficulty] ?? 1),
  );

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
export const BLOCKS: Record<string, string> = {
  warmup: "Warm-up",
  weights: "Weights",
  stretch: "Stretch",
  strength: "Strength",
  specialty: "Specialty",
};

/**
 * This person's workouts on a date, with each exercise marked done if they
 * logged it that day, and who they train with when it's a together workout.
 */
export function workoutsOn(list: Snapshot, person: string, date: string) {
  const day = WEEKDAYS[dayOfWeek(date)];
  const slots = (list.plan ?? []).filter((s) => s.day === day);
  const done = new Set(
    list.logs
      .filter((l) => l.profile_id === person && l.log_date === date)
      .map((l) => l.exercise_id),
  );
  return (list.workouts ?? [])
    .filter((w) =>
      slots.some((s) => s.profile_id === person && s.workout_id === w.id),
    )
    .map((w) => ({
      ...w,
      steps: w.steps.flatMap((step) => {
        const exercise = list.exercises.find((e) => e.id === step.exercise_id);
        return exercise
          ? [{ ...step, exercise, done: done.has(step.exercise_id) }]
          : [];
      }),
      partners: w.shared
        ? (list.everyone ?? []).filter(
            (p) =>
              p.id !== person &&
              slots.some((s) => s.profile_id === p.id && s.workout_id === w.id),
          )
        : [],
    }));
}

/**
 * Days in a row, counted from the logs. The current run is only alive if it
 * reaches today or yesterday.
 */
export function streaks(dates: string[], today: string) {
  let best = 0;
  let run = 0;
  let previous = "";
  for (const date of [...new Set(dates)].sort()) {
    run = previous && addDays(previous, 1) === date ? run + 1 : 1;
    best = Math.max(best, run);
    previous = date;
  }
  const current = previous >= addDays(today, -1) ? run : 0;
  return {
    current,
    best,
    next: MILESTONES.find((m) => m > current) ?? null,
  };
}

function setTarget(
  settings: Setting[],
  person: string,
  exercise: string,
  target: number | null,
) {
  const mine = (s: Setting) =>
    s.profile_id === person && s.exercise_id === exercise;
  return settings.some(mine)
    ? settings.map((s) => (mine(s) ? { ...s, target } : s))
    : [
        ...settings,
        {
          profile_id: person,
          exercise_id: exercise,
          minutes: null,
          target,
        },
      ];
}

function addMinutes(screen: ScreenTime[], person: string, by: number) {
  const mine = screen.find((s) => s.profile_id === person) ?? {
    profile_id: person,
    minutes: 0,
    best_streak: 0,
  };
  return [
    ...screen.filter((s) => s !== mine),
    { ...mine, minutes: Math.max(0, cents(mine.minutes + by)) },
  ];
}

/** The saved copy as it will look once the change reaches the server. */
export function applyChange(list: Snapshot, change: Change): Snapshot {
  if (change.type === "undo") {
    const old = list.logs.find((l) => l.id === change.id);
    if (!old) return list;
    const untouched =
      old.target_after !== null &&
      settingFor(list, old.profile_id, old.exercise_id)?.target ===
        old.target_after;
    return {
      ...list,
      logs: list.logs.filter((l) => l !== old),
      screen: addMinutes(list.screen, old.profile_id, -old.minutes_earned),
      settings: untouched
        ? setTarget(
            list.settings,
            old.profile_id,
            old.exercise_id,
            old.target_before,
          )
        : list.settings,
    };
  }

  const e = list.exercises.find((x) => x.id === change.exercise);
  if (!e || list.logs.some((l) => l.id === change.id)) return list;
  const earned = minutesFor(list, change.person, e);
  const target = targetFor(list, change.person, e);
  const next =
    change.amount >= target
      ? Math.max(target + 1, Math.round(change.amount * 1.5))
      : null;
  return {
    ...list,
    logs: [
      {
        id: change.id,
        profile_id: change.person,
        exercise_id: e.id,
        amount: change.amount,
        minutes_earned: earned,
        log_date: change.date,
        logged_at: change.at,
        target_before: next === null ? null : target,
        target_after: next,
      },
      ...list.logs,
    ],
    screen: addMinutes(list.screen, change.person, earned),
    settings:
      next === null
        ? list.settings
        : setTarget(list.settings, change.person, e.id, next),
  };
}

export const applyAll = (list: Snapshot, pending: Change[]) =>
  pending.reduce(applyChange, list);
