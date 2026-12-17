import assert from "node:assert/strict";
import { test } from "node:test";

import {
  addMonths,
  dollars,
  nextInterest,
  scheduledOn,
  sum,
  tickableDays,
} from "../src/lib/pocket/rules.ts";

test("goal days", () => {
  assert.equal(scheduledOn(null, "2026-12-17"), true);
  assert.equal(scheduledOn(["thu"], "2026-12-17"), true);
  assert.equal(scheduledOn(["mon", "fri"], "2026-12-17"), false);
  assert.deepEqual(
    [tickableDays("2026-12-17")[0], tickableDays("2026-12-17").at(-1)],
    ["2026-12-17", "2026-12-11"],
  );
});

test("months don't drift", () => {
  assert.equal(addMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(addMonths("2026-01-31", 2), "2026-03-31");
  assert.equal(addMonths("2026-12-24", 1), "2027-01-24");
});

test("money", () => {
  assert.deepEqual(nextInterest(283.31, 2.5, "2026-11-19", 0), {
    date: "2026-12-19",
    amount: 0.59,
  });
  assert.equal(nextInterest(-5, 2.5, "2026-11-19", 0).amount, 0);
  assert.equal(sum([{ amount: 0.1 }, { amount: 0.2 }]), 0.3);
  assert.equal(dollars(-2), "-$2.00");
});
