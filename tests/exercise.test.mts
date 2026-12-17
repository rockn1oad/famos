import assert from "node:assert/strict";
import { test } from "node:test";

import {
  applyAll,
  exercisesFor,
  streaks,
  workoutsOn,
  type Change,
  type Exercise,
  type Snapshot,
} from "../src/lib/exercise/rules.ts";

const exercise = (id: string): Exercise => ({
  id,
  name: id,
  icon: "",
  default_minutes: 5,
  unit_label: "",
  difficulty: "medium",
  track_type: "reps",
  base_target: 10,
  categories: [],
  description: "",
  video_url: null,
});

const list: Snapshot = {
  at: "",
  isParent: false,
  people: [],
  categories: [],
  exercises: [exercise("push"), exercise("only")],
  assignments: [{ exercise_id: "only", profile_id: "other" }],
  settings: [],
  logs: [],
  screen: [],
};

const log: Change = {
  type: "log",
  id: "1",
  person: "me",
  exercise: "push",
  amount: 12,
  date: "2026-12-17",
  at: "",
};

test("offline log: minutes, a higher goal, and sent twice counts once", () => {
  const after = applyAll(list, [log, log]);
  assert.equal(after.logs.length, 1);
  assert.equal(after.screen[0].minutes, 10);
  assert.equal(after.settings[0].target, 18);
});

test("undo puts minutes and goal back", () => {
  const after = applyAll(list, [log, { type: "undo", id: "1" }]);
  assert.equal(after.logs.length, 0);
  assert.equal(after.screen[0].minutes, 0);
  assert.equal(after.settings[0].target, 10);
});

test("assigned exercises are only for those people", () => {
  assert.deepEqual(
    exercisesFor(list, "me").map((e) => e.id),
    ["push"],
  );
});

test("streak: alive through yesterday, best kept", () => {
  const dates = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-16"];
  assert.deepEqual(streaks(dates, "2026-12-17"), {
    current: 1,
    best: 3,
    next: 3,
  });
  assert.equal(streaks(dates, "2026-12-18").current, 0);
});

test("today's workout: scheduled day, done steps and partners", () => {
  const planned: Snapshot = {
    ...list,
    everyone: [
      { id: "me", name: "Me" },
      { id: "you", name: "You" },
    ],
    workouts: [
      {
        id: "w",
        name: "W",
        icon: "",
        notes: null,
        specialty_label: null,
        shared: true,
        steps: [
          {
            id: "s",
            exercise_id: "push",
            target: null,
            block: null,
            detail: null,
          },
        ],
      },
    ],
    plan: ["me", "you"].map((profile_id) => ({
      workout_id: "w",
      profile_id,
      day: "thu",
    })),
  };
  const [w] = workoutsOn(applyAll(planned, [log]), "me", "2026-12-17");
  assert.equal(w.steps[0].done, true);
  assert.deepEqual(
    w.partners.map((p) => p.name),
    ["You"],
  );
  assert.equal(workoutsOn(planned, "me", "2026-12-18").length, 0);
  assert.equal(workoutsOn(list, "me", "2026-12-17").length, 0);
});
