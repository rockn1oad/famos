import assert from "node:assert/strict";
import { test } from "node:test";

import { matchesSearch } from "../src/lib/pantry/search.ts";

test("finds by part of the name, in any order and any case", () => {
  assert.ok(matchesSearch("Vanilla Extract", "vanil"));
  assert.ok(matchesSearch("Vanilla Extract", "EXTRACT van"));
  assert.ok(matchesSearch("Jalapeño Peppers", "jalapeno"));
});

test("forgives one typo in longer words", () => {
  assert.ok(matchesSearch("Vanilla Extract", "vanila"));
  assert.ok(matchesSearch("Ketchup", "ketcup"));
  assert.ok(matchesSearch("Cinnamon", "cinamon"));
});

test("doesn't match unrelated things", () => {
  assert.ok(!matchesSearch("Butter", "vanila"));
  assert.ok(!matchesSearch("Milk", "mild cheese"));
  assert.ok(!matchesSearch("Ham", "jam"));
});
