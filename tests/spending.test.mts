// Unit tests for the bill check and grocery spending: npm test
import assert from "node:assert/strict";
import { test } from "node:test";

import { checkBills, type CheckedBill } from "../src/lib/money/billCheck.ts";
import {
  byCategory,
  cycleAt,
  cycleSpend,
  overpaid,
  type Purchase,
} from "../src/lib/money/spend.ts";

const bill = (id: string, monthly: number, match: string): CheckedBill => ({
  id,
  type: "bill",
  monthly,
  match_text: match,
  check_snooze_until: null,
  check_note: null,
});

test("bills are matched to the nearest amount and flagged", () => {
  const checks = checkBills(
    [
      bill("house", 100, "insureco"),
      bill("car", 250, "insureco"),
      bill("phone", 50, "phoneco"),
      bill("gone", 20, "nothing"),
    ],
    [
      { date: "2030-03-01", name: "INSURECO", amount: 100 },
      { date: "2030-03-01", name: "INSURECO", amount: 265 },
      { date: "2030-03-05", name: "PhoneCo", amount: 50.4 },
      { date: "2029-01-01", name: "Nothing", amount: 20 },
    ],
    new Map(),
    "2030-03-10",
  );
  assert.deepEqual(
    checks.map((c) => [c.bill_id, c.status]),
    [
      ["house", "ok"],
      ["car", "higher"],
      ["phone", "ok"],
      ["gone", "not_seen"],
    ],
  );
});

test("a new budget price waits for the next charge; snoozes hide", () => {
  const lines = [{ date: "2030-03-01", name: "phoneco", amount: 50 }];
  const phone = bill("phone", 60, "phoneco");
  const run = (b: CheckedBill, changed = new Map<string, string>()) =>
    checkBills([b], lines, changed, "2030-03-10")[0].status;
  assert.equal(run(phone, new Map([["phone", "2030-03-02"]])), "new_price");
  assert.equal(run({ ...phone, check_snooze_until: "2030-04-01" }), "snoozed");
  assert.equal(run({ ...phone, check_snooze_until: "2030-03-01" }), "lower");
});

test("two-weekly charges are compared as a monthly amount", () => {
  const [check] = checkBills(
    [bill("loan", 216.67, "lender")],
    ["2030-02-01", "2030-02-15", "2030-03-01"].map((date) => ({
      date,
      name: "Lender",
      amount: 100,
    })),
    new Map(),
    "2030-03-10",
  );
  assert.equal(check.status, "ok");
});

const buy = (
  item_name: string,
  price: number,
  noted_on: string,
  size: string | null = null,
  category_key: string | null = null,
): Purchase => ({
  item_name,
  store: "Shop",
  price,
  size,
  noted_on,
  category_key,
});

test("a cycle's spending, projection and categories", () => {
  const range = cycleAt("2030-01-01", "2 weeks", "2030-01-07", 0);
  const spend = cycleSpend(
    [
      buy("A", 100, "2030-01-02", null, "produce"),
      buy("B", 50, "2030-01-07", null, "gone"),
      buy("C", 999, "2029-12-31"),
    ],
    range,
    { amount: 400, goal: 50 },
    "2030-01-07",
  );
  assert.equal(spend.spent, 150);
  assert.equal(spend.remaining, 250);
  assert.equal(spend.daysLeft, 7);
  assert.equal(spend.projected, 300);
  assert.equal(spend.shortfall, 0);
  assert.deepEqual(
    [...byCategory(spend.purchases, ["produce"])],
    [
      ["produce", 100],
      [null, 50],
    ],
  );
  assert.equal(
    cycleAt("2030-01-01", "2 weeks", "2030-01-07", 1).start,
    "2029-12-18",
  );
});

test("overpaying is measured per unit", () => {
  const result = overpaid([
    buy("Rice", 10, "2030-01-01", "2 kg"),
    buy("rice", 8, "2030-01-02", "1 kg"),
  ]);
  assert.equal(result.length, 1);
  assert.equal(result[0].over, 3);
});
