import assert from "node:assert/strict";
import { test } from "node:test";

import { guessEmoji } from "../src/lib/pantry/emoji.ts";

test("common items get a matching picture", () => {
  assert.equal(guessEmoji("2% Milk"), "🥛");
  assert.equal(guessEmoji("Cheddar Cheese Slices"), "🧀");
  assert.equal(guessEmoji("Cream Cheese"), "🧀");
  assert.equal(guessEmoji("Baby Spinach"), "🥬");
  assert.equal(guessEmoji("Ground cumin"), "🧂");
  assert.equal(guessEmoji("Chicken Broth"), "🥫");
  assert.equal(guessEmoji("Ground Beef"), "🥩");
});

test("anything unknown still gets one", () => {
  assert.equal(guessEmoji("Zzyzx"), "🛒");
});
