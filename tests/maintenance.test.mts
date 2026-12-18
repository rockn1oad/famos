import assert from "node:assert/strict";
import { test } from "node:test";

import { doneOn, dueLabel, dueStatus } from "../src/lib/home/maintenance.ts";

test("due status", () => {
  const status = (d: string | null) => dueStatus(d, "2026-12-17").status;
  assert.equal(status("2026-12-16"), "overdue");
  assert.equal(status("2026-12-24"), "soon");
  assert.equal(status("2026-12-25"), "later");
  assert.equal(status(null), "none");
});

test("done moves the next date on", () => {
  assert.deepEqual(doneOn("2026-12-28", 7), {
    last_done: "2026-12-28",
    next_due: "2027-01-04",
  });
  assert.equal(doneOn("2026-12-28", null).next_due, null);
  assert.equal(dueLabel(-1), "1 day overdue");
  assert.equal(dueLabel(3), "Due in 3 days");
});
