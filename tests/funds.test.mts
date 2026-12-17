// Unit tests for the fund math: npm test
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  addMonths,
  dueSoon,
  isItemPaid,
  monthsToGoal,
  onDay,
  projectFund,
  type FundItem,
} from "../src/lib/money/funds.ts";

const item = (amount: number, extra: Partial<FundItem>): FundItem => ({
  id: "x",
  name: "x",
  amount,
  due_date: null,
  paid_on: null,
  when_label: null,
  ...extra,
});

test("months are clamped to the end of a short one", () => {
  assert.equal(addMonths("2030-01-31", 1), "2030-02-28");
  assert.equal(addMonths("2030-03-15", -6), "2029-09-15");
});

test("a paid item comes back six months before it's due", () => {
  const paid = { paid_on: "2030-01-10", due_date: "2031-01-15" };
  assert.equal(isItemPaid(paid, "2030-07-14"), true);
  assert.equal(isItemPaid(paid, "2030-07-15"), false);
  assert.equal(
    isItemPaid({ paid_on: "2030-01-10", due_date: null }, "2040-01-01"),
    true,
  );
});

test("the projection flags the first day the fund would be short", () => {
  const p = projectFund(
    100,
    [
      item(150, { due_date: "2030-02-01" }),
      item(200, { due_date: "2030-03-01" }),
    ],
    [
      {
        source_name: "pay",
        amount: 60,
        frequency: "monthly",
        anchor_date: "2030-01-01",
      },
    ],
    "2030-01-15",
  )!;
  assert.equal(p.negativeDate, "2030-03-01");
  assert.equal(p.shortfall, 130);
  assert.deepEqual(onDay(100, p.steps, "2030-02-01"), {
    before: 160,
    after: 10,
  });
  assert.equal(projectFund(100, [item(1, {})], [], "2030-01-15"), null);
});

test("items named for this month or next, and goals", () => {
  const items = [
    item(50, { when_label: "Jan" }),
    item(30, { when_label: "late Feb" }),
    item(99, { when_label: "Jul" }),
  ];
  assert.deepEqual(dueSoon(60, items, "2030-01-31"), {
    count: 2,
    total: 80,
    short: 20,
  });
  assert.equal(monthsToGoal(400, 1000, 90), 7);
  assert.equal(monthsToGoal(400, 1000, 0), null);
  assert.equal(monthsToGoal(1000, 1000, 0), 0);
});
