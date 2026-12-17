/**
 * Device storage and the server side of exercise logging. Browser only.
 */
import { createClient } from "@/lib/supabase/client";

import type { Change, Pending, Snapshot } from "./rules";

const LIST_KEY = "famos.exercise.list";
const QUEUE_KEY = "famos.exercise.queue";
const PAGE = 1000;

type Saved = { userId: string; list: Snapshot };

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}

export const savedList = () => read<Saved>(LIST_KEY);

export const saveList = (userId: string, list: Snapshot) =>
  localStorage.setItem(LIST_KEY, JSON.stringify({ userId, list }));

/** Forget the saved copy (someone signed out or another person signed in). */
export const clearList = () => localStorage.removeItem(LIST_KEY);

/** Changes not yet sent. Kept per person, so nobody sends another's. */
export const queue = (userId: string): Pending[] =>
  read<Record<string, Pending[]>>(QUEUE_KEY)?.[userId] ?? [];

function setQueue(userId: string, pending: Pending[]) {
  const all = read<Record<string, Pending[]>>(QUEUE_KEY) ?? {};
  all[userId] = pending;
  localStorage.setItem(QUEUE_KEY, JSON.stringify(all));
}

export function enqueue(userId: string, change: Change) {
  setQueue(userId, [
    ...queue(userId),
    { ...change, opId: crypto.randomUUID() },
  ]);
}

/** Send one change. Both are safe to send twice. */
function send(change: Change) {
  const db = createClient();
  return change.type === "log"
    ? db.rpc("log_exercise", {
        id: change.id,
        person: change.person,
        exercise: change.exercise,
        amount: change.amount,
        log_date: change.date,
        workout: change.workout,
      })
    : db.rpc("undo_exercise_log", { id: change.id });
}

// The database said no and always will: not allowed, bad value, or gone.
const REFUSED = /^(42501|P0002|22|23)/;

/**
 * Send waiting changes in order. Stops at a network or sign-in problem and
 * keeps the rest; drops a change the database refuses, or it would block the
 * queue for good. Returns how many were refused.
 */
export async function sendQueue(userId: string) {
  let refused = 0;
  for (;;) {
    const [next] = queue(userId);
    if (!next) return refused;
    const { error, status } = await send(next);
    if (error) {
      if (status === 401 || !REFUSED.test(error.code)) throw error;
      console.error("exercise change refused", next.type, error.code);
      refused++;
    }
    setQueue(
      userId,
      queue(userId).filter((p) => p.opId !== next.opId),
    );
  }
}

/** A fresh copy of everything this person is allowed to see. */
export async function fetchList(userId: string): Promise<Snapshot> {
  const db = createClient();

  async function logs() {
    const rows: Snapshot["logs"] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await db
        .from("exercise_logs")
        .select(
          "id, profile_id, exercise_id, amount, minutes_earned, log_date, logged_at, target_before, target_after",
        )
        .order("logged_at", { ascending: false })
        .order("id")
        .range(from, from + PAGE - 1);
      if (error) throw error;
      rows.push(...data);
      if (data.length < PAGE) return rows;
    }
  }

  const [
    people,
    categories,
    exercises,
    assignments,
    settings,
    screen,
    all,
    workouts,
    steps,
    plan,
  ] = await Promise.all([
    db.from("profiles").select("id, name:display_name, role").order("role"),
    db
      .from("exercise_categories")
      .select("key, label, icon")
      .order("sort_order"),
    db
      .from("exercises")
      .select(
        "id, name, icon, default_minutes, unit_label, difficulty, track_type, base_target, categories, description, video_url",
      )
      .eq("active", true)
      .order("name"),
    db.from("exercise_assignments").select("exercise_id, profile_id"),
    db
      .from("exercise_settings")
      .select("profile_id, exercise_id, minutes, target"),
    db.from("screen_time").select("profile_id, minutes, best_streak"),
    logs(),
    db
      .from("workouts")
      .select("id, name, icon, notes, specialty_label, shared")
      .eq("active", true)
      .order("name"),
    db
      .from("workout_exercises")
      .select("id, workout_id, exercise_id, target, block, detail")
      .order("sort_order"),
    db.from("workout_plan").select("workout_id, profile_id, day"),
  ]);
  const error =
    people.error ??
    categories.error ??
    exercises.error ??
    assignments.error ??
    settings.error ??
    screen.error ??
    workouts.error ??
    steps.error ??
    plan.error;
  if (error) throw error;

  const isParent = people.data!.find((p) => p.id === userId)?.role === "parent";
  return {
    at: new Date().toISOString(),
    isParent,
    // A parent can log for a kid; a kid only for themselves.
    people: people
      .data!.filter((p) => p.id === userId || (isParent && p.role === "kid"))
      .sort((a, b) => Number(b.id === userId) - Number(a.id === userId))
      .map(({ id, name }) => ({ id, name })),
    categories: categories.data!,
    exercises: exercises.data!,
    assignments: assignments.data!,
    settings: settings.data!,
    screen: screen.data!,
    logs: all,
    everyone: people.data!.map(({ id, name }) => ({ id, name })),
    workouts: workouts.data!.map((w) => ({
      ...w,
      steps: steps.data!.filter((s) => s.workout_id === w.id),
    })),
    plan: plan.data!,
  };
}
