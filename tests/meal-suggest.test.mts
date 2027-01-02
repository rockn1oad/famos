import assert from "node:assert/strict";
import { test } from "node:test";

import {
  cookable,
  pickHealthy,
  similarDish,
  type Candidate,
} from "../src/lib/meals/suggest.ts";

const recipe = (id: string, more: Partial<Candidate> = {}): Candidate => ({
  id,
  name: id,
  meal_types: ["dinner"],
  has_veggie: true,
  has_protein: true,
  servings: 4,
  family_rating: null,
  favorites: 0,
  optOuts: 0,
  ...more,
});
const dinners = ["2026-12-21", "2026-12-22", "2026-12-23"].map((date) => ({
  date,
  slot: "dinner",
}));

test("picks healthy, favourites first, with no repeats", () => {
  const picks = pickHealthy(
    [
      recipe("plain"),
      recipe("loved", { favorites: 2 }),
      recipe("solo", { servings: 1 }),
      recipe("no-veg", { has_veggie: false }),
      recipe("one-swaps", { optOuts: 1 }),
      recipe("half-swap", { optOuts: 2 }),
      recipe("disliked", { family_rating: 2 }),
      recipe("lunch", { meal_types: ["lunch"] }),
    ],
    dinners,
    new Set(),
    4,
  );
  assert.deepEqual(
    picks.map((p) => p.recipeId),
    ["loved", "plain", "one-swaps"],
  );
});

test("skips what's already planned", () => {
  assert.deepEqual(pickHealthy([recipe("a")], dinners, new Set(["a"]), 4), []);
});

test("ranks recipes by what's in the pantry, ignoring salt and water", () => {
  const stock = ["Eggs", "Milk", "Cheddar Cheese"].map((name) => ({
    id: name,
    name,
    status: "ok",
  }));
  const ranked = cookable(
    [
      { name: "Cake", ingredients: ["eggs", "flour", "sugar"] },
      { name: "Omelette", ingredients: ["eggs", "milk", "salt"] },
      { name: "Salad", ingredients: ["lettuce"] },
    ],
    stock,
  );
  assert.deepEqual(
    ranked.map((r) => [r.recipe.name, r.have, r.total]),
    [
      ["Omelette", 2, 2],
      ["Cake", 1, 3],
    ],
  );
});

test("suggests the most similar dish the person does eat", () => {
  const dish = (id: string, ingredients: string[]) => ({
    id,
    meal_types: ["dinner"],
    ingredients,
  });
  const tacos = dish("tacos", ["ground beef", "tortillas", "cheese"]);
  const others = [
    dish("quesadilla", ["tortillas", "cheese"]),
    dish("burgers", ["ground beef", "buns"]),
    dish("soup", ["carrots"]),
  ];
  assert.equal(similarDish(tacos, others, new Set())?.id, "quesadilla");
  assert.equal(
    similarDish(tacos, others, new Set(["quesadilla"]))?.id,
    "burgers",
  );
  assert.equal(similarDish(tacos, [others[2]], new Set()), null);
});
