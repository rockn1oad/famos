import assert from "node:assert/strict";
import { test } from "node:test";

import { formatTime } from "../src/lib/dates.ts";

test("times read as 12-hour clock", () => {
  assert.equal(formatTime("18:30:00"), "6:30 PM");
  assert.equal(formatTime("07:05"), "7:05 AM");
  assert.equal(formatTime("12:00"), "12:00 PM");
  assert.equal(formatTime("00:15"), "12:15 AM");
});
