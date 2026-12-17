// Unit tests for the money math: npm test
import assert from "node:assert/strict";
import { test } from "node:test";

import { cycleBounds, isPaid, monthlyPlan } from "../src/lib/money/plan.ts";

test("the monthly plan splits take-home the way the old app did", () => {
  const plan = monthlyPlan(
    [{ biweekly: 1000 }, { biweekly: 200 }],
    [
      { type: "bill", monthly: 100 },
      { type: "loan", monthly: 900.5 },
      { type: "variable", monthly: 400 },
      { type: "emergency", monthly: 50 },
    ],
    [{ monthly: 75.25 }, { monthly: 0 }],
  );
  assert.deepEqual(plan, {
    income: 2600,
    fixed: 1000.5,
    variable: 400,
    savings: 50,
    setAside: 75.25,
    left: 1074.25,
  });
});

test("a paid tick lasts until the month ends", () => {
  assert.equal(isPaid("2030-01-31", "2030-01-31"), true);
  assert.equal(isPaid("2030-01-31", "2030-02-01"), false);
  assert.equal(isPaid(null, "2030-01-01"), false);
});

test("budget cycles repeat from the anchor day, forwards and backwards", () => {
  assert.deepEqual(cycleBounds("2030-01-10", "2 weeks", "2030-01-23"), {
    start: "2030-01-10",
    end: "2030-01-23",
  });
  assert.deepEqual(cycleBounds("2030-01-10", "2 weeks", "2030-01-24"), {
    start: "2030-01-24",
    end: "2030-02-06",
  });
  assert.deepEqual(cycleBounds("2030-01-10", "1 week", "2030-01-09"), {
    start: "2030-01-03",
    end: "2030-01-09",
  });
});
