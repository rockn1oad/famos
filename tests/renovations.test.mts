import assert from "node:assert/strict";
import { test } from "node:test";

import {
  costLabel,
  lastPlace,
  summarize,
} from "../src/lib/home/renovations.ts";

test("progress and estimate come from the steps", () => {
  assert.deepEqual(
    summarize([
      { done: true, cost_low: 100, cost_high: 200 },
      { done: false, cost_low: 50, cost_high: 50 },
      { done: false, cost_low: null, cost_high: null },
    ]),
    { done: 1, total: 3, pct: 33, low: 150, high: 250, quotes: 1 },
  );
  assert.equal(summarize([]).pct, 0);
});

test("cost text", () => {
  assert.equal(costLabel(null, null), "needs a quote");
  assert.equal(costLabel(1500, 3000), "$1,500–$3,000");
  assert.equal(costLabel(50, 50), "$50");
  assert.equal(costLabel(null, 80), "$80");
});

test("new and skipped steps go to the end", () => {
  assert.equal(lastPlace([]), 0);
  assert.equal(lastPlace([0, 7, 2]), 8);
});
