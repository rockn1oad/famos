import assert from "node:assert/strict";
import { test } from "node:test";

import {
  goalDone,
  nextBillDue,
  relativeDay,
  splitJobs,
} from "../src/lib/home/overview.ts";

test("an unpaid bill is due this month, overdue once the day has passed", () => {
  assert.deepEqual(nextBillDue({ due_day: 28, paid_on: null }, "2026-12-25"), {
    date: "2026-12-28",
    days: 3,
    overdue: false,
  });
  assert.equal(
    nextBillDue({ due_day: 1, paid_on: null }, "2026-12-25").overdue,
    true,
  );
});

test("a bill paid this month is next due next month", () => {
  const b = nextBillDue({ due_day: 28, paid_on: "2026-12-20" }, "2026-12-25");
  assert.equal(b.date, "2027-01-28");
  assert.equal(b.overdue, false);
  // Paid last month doesn't count.
  assert.equal(
    nextBillDue({ due_day: 28, paid_on: "2026-11-28" }, "2026-12-25").date,
    "2026-12-28",
  );
});

test("day 31 falls back to the month's last day", () => {
  assert.equal(
    nextBillDue({ due_day: 31, paid_on: null }, "2027-02-10").date,
    "2027-02-28",
  );
  assert.equal(
    nextBillDue({ due_day: 31, paid_on: "2027-01-31" }, "2027-01-31").date,
    "2027-02-28",
  );
});

test("relative days and goals", () => {
  assert.equal(relativeDay(0), "Today");
  assert.equal(relativeDay(3), "In 3 days");
  assert.equal(relativeDay(-2), "2 days ago");
  assert.equal(goalDone({ target_minutes: null }, undefined), false);
  assert.equal(goalDone({ target_minutes: null }, { minutes: null }), true);
  assert.equal(goalDone({ target_minutes: 20 }, { minutes: 10 }), false);
  assert.equal(goalDone({ target_minutes: 20 }, { minutes: 20 }), true);
});

test("jobs split into due today and later this week", () => {
  const jobs = [
    "2026-12-28",
    "2026-12-30",
    "2027-01-05",
    "2027-01-06",
    null,
  ].map((next_due) => ({ next_due }));
  const { today, week } = splitJobs(jobs, "2026-12-30");
  assert.deepEqual(
    today.map((j) => j.next_due),
    ["2026-12-28", "2026-12-30"],
  );
  assert.deepEqual(
    week.map((j) => j.next_due),
    ["2027-01-05"],
  );
});
