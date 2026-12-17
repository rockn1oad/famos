import assert from "node:assert/strict";
import { test } from "node:test";

import {
  clashes,
  clock,
  daysFrom,
  driveWindow,
  gettingThere,
  type EventLike,
} from "../src/lib/calendar/rules.ts";

const event = (over: Partial<EventLike>): EventLike => ({
  id: "a",
  kind: "sports",
  start_date: "2026-12-17",
  end_date: "2026-12-17",
  who: ["kid"],
  start_time: "18:30",
  arrive_early_min: 30,
  arrive_early_max: 45,
  travel_min: 15,
  travel_max: 20,
  ...over,
});

test("leave by allows for the slowest drive", () => {
  const trip = gettingThere(event({}));
  assert.equal(clock(trip.leaveBy!), "5:40 PM");
  assert.deepEqual(
    [clock(trip.arrive!.from), clock(trip.arrive!.to)],
    ["5:45 PM", "6:00 PM"],
  );
  assert.equal(gettingThere(event({ start_time: null })).leaveBy, null);
  assert.equal(gettingThere(event({ travel_min: null })).leaveBy! > 0, true);
});

test("drive window and days", () => {
  assert.deepEqual(driveWindow(16), { min: 14, max: 19 });
  assert.equal(daysFrom("2026-12-30", "2027-01-02").length, 4);
  assert.equal(clock("00:05"), "12:05 AM");
});

test("clinic clashes", () => {
  const clinic = event({ id: "c", kind: "clinic", start_time: "19:00" });
  const level = (over: Partial<EventLike>) =>
    clashes(clinic, [event(over)])[0]?.level;
  assert.equal(level({}), "clash");
  assert.equal(level({ start_time: "17:00" }), "tight");
  assert.equal(level({ start_time: "09:00" }), undefined);
  assert.equal(level({ start_time: null }), "same day");
  assert.equal(level({ who: ["other"] }), undefined);
});
