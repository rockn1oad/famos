import assert from "node:assert/strict";
import { test } from "node:test";

import { buildBlocks, clock, moveId } from "../src/lib/coach/plan.ts";
import {
  initialRunner,
  projectedFinish,
  reduceRunner,
  type RunnerAction,
} from "../src/lib/coach/runner.ts";

const row = (
  id: string,
  name: string,
  minutes: number,
  focus: string | null,
) => ({
  id,
  minutes,
  drill: { name, focus, description: null, video_url: null },
});

test("blocks get start times and tones", () => {
  const blocks = buildBlocks([
    row("a", "Warm-up skate", 8, "Warm-up"),
    row("b", "Edges", 8, "Warm-up"),
    row("c", "Water break", 2, null),
    row("d", "2-on-1 rush", 10, "Rush"),
  ]);
  assert.deepEqual(
    blocks.map((b) => b.start),
    [0, 8, 16, 18],
  );
  assert.deepEqual(
    blocks.map((b) => b.tone),
    ["blue", "blue", "gray", "navy"],
  );
});

test("a goalie alternate rides along with its block", () => {
  const info = (name: string) => ({
    name,
    focus: null,
    description: "d",
    video_url: null,
  });
  const [a, b] = buildBlocks([
    {
      id: "a",
      minutes: 8,
      drill: info("Edges"),
      goalie_drill: info("T-pushes"),
    },
    { id: "b", minutes: 8, drill: info("Passing"), goalie_drill: null },
  ]);
  assert.equal(a.goalie?.name, "T-pushes");
  assert.equal(b.goalie, null);
  assert.equal(a.minutes, 8);
});

test("clock formats minutes and seconds", () => {
  assert.equal(clock(600), "10:00");
  assert.equal(clock(59), "0:59");
  assert.equal(clock(-5), "0:00");
});

const mins = [8, 8, 10];
const run = (actions: RunnerAction[]) =>
  actions.reduce((s, a) => reduceRunner(s, a, mins), initialRunner(mins));

test("starting runs the first drill; the clock counts down and stops at 0", () => {
  let s = run([{ type: "start" }]);
  assert.equal(s.view, "block");
  assert.equal(s.remaining, 480);
  s = reduceRunner(s, { type: "tick" }, mins);
  assert.equal(s.remaining, 479);
  s = run([
    { type: "start" },
    { type: "adjust", seconds: -470 },
    { type: "tick" },
    { type: "tick" },
  ]);
  assert.equal(s.remaining, 8);
  s = run([
    { type: "open", index: 2 },
    { type: "toggle" },
    { type: "adjust", seconds: -600 },
    { type: "tick" },
  ]);
  assert.equal(s.remaining, 0);
  assert.equal(s.running, false);
});

test("pace: on time until a drill runs long or is cut short", () => {
  const s = run([{ type: "open", index: 1 }]);
  assert.equal(projectedFinish(s, mins), 26 * 60);
  // +1 min on the drill means finishing a minute later.
  const longer = run([
    { type: "open", index: 1 },
    { type: "adjust", seconds: 60 },
  ]);
  assert.equal(projectedFinish(longer, mins), 27 * 60);
  // Skipping ahead after only 2 minutes of the first drill: 2 min spent.
  let s2 = run([{ type: "start" }]);
  s2 = { ...s2, run: 120, remaining: 360 };
  s2 = reduceRunner(s2, { type: "next" }, mins);
  assert.equal(s2.cur, 1);
  assert.equal(s2.before, 120);
  assert.equal(projectedFinish(s2, mins), 120 + 8 * 60 + 10 * 60);
  assert.equal(s2.running, true);
});

test("next on the last drill finishes the practice", () => {
  const s = run([{ type: "open", index: 2 }, { type: "next" }]);
  assert.equal(s.done, true);
  assert.equal(s.view, "plan");
  assert.equal(s.running, false);
});

test("moving a block swaps it with its neighbour, and stops at the ends", () => {
  assert.deepEqual(moveId(["a", "b", "c"], "b", -1), ["b", "a", "c"]);
  assert.deepEqual(moveId(["a", "b", "c"], "b", 1), ["a", "c", "b"]);
  assert.deepEqual(moveId(["a", "b", "c"], "a", -1), ["a", "b", "c"]);
  assert.deepEqual(moveId(["a", "b", "c"], "c", 1), ["a", "b", "c"]);
  assert.deepEqual(moveId(["a", "b"], "x", 1), ["a", "b"]);
});
