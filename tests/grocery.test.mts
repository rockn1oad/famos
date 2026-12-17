// Unit tests for the shopping list logic: npm test
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildMealList,
  itemKey,
  matchPantry,
} from "../src/lib/grocery/list.ts";
import { applyAll, type Snapshot } from "../src/lib/grocery/offline.ts";

const meal = (date: string, ...names: string[]) => ({
  date,
  slot: "dinner",
  recipe: `Meal ${date}`,
  ingredients: names.map((name) => ({ name, quantity: "1" })),
});
const check = (status: string, ...dates: string[]) => ({
  item_key: "tomato",
  status,
  covered_dates: dates,
  cleared: false,
});

test("same ingredient across meals is one line; water and salt are left off", () => {
  const list = buildMealList(
    [
      meal("2030-01-02", "Tomato", "Water"),
      meal("2030-01-01", "Tomatoes (ripe)", "Salt"),
    ],
    [],
    [],
  );
  assert.deepEqual(
    list.map((l) => l.key),
    ["tomato"],
  );
  assert.deepEqual(list[0].dates, ["2030-01-01", "2030-01-02"]);
});

test("a tick stops counting when a newly planned meal needs the item", () => {
  const meals = [meal("2030-01-01", "Tomatoes")];
  const checks = [check("got", "2030-01-01")];
  assert.equal(buildMealList(meals, checks, [])[0].checked, true);
  meals.push(meal("2030-01-05", "Tomatoes"));
  assert.equal(buildMealList(meals, checks, [])[0].checked, false);
});

test("'don't need it' is separate from 'got it'", () => {
  const [line] = buildMealList(
    [meal("2030-01-01", "Tomatoes")],
    [check("skip", "2030-01-01")],
    [],
  );
  assert.deepEqual([line.checked, line.skipped], [false, true]);
});

test("optional only when every use says so", () => {
  const optional = meal("2030-01-01", "Basil (optional)");
  assert.equal(buildMealList([optional], [], [])[0].optional, true);
  const both = [optional, meal("2030-01-02", "Basil")];
  assert.equal(buildMealList(both, [], [])[0].optional, false);
});

test("pantry matching needs the same last word", () => {
  const pantry = [
    { id: "a", name: "Cheddar Cheese Slices", status: "ok" },
    { id: "b", name: "Shredded Cheddar Cheese", status: "low" },
    { id: "c", name: "Taco Seasoning", status: "ok" },
  ];
  assert.equal(matchPantry(pantry, "Cheddar Cheese")?.id, "b");
  assert.equal(matchPantry(pantry, "taco seasoning (mild)")?.id, "c");
  assert.equal(matchPantry(pantry, "Cheese Sauce"), null);
  assert.equal(itemKey("Eggs"), "egg");
  assert.equal(itemKey("Potatoes"), itemKey("potato"));
});

test("queued changes replay on a fresh copy, and replaying is harmless", () => {
  const empty: Snapshot = {
    at: "",
    canEdit: true,
    items: [],
    meals: [],
    checks: [],
    pantry: [],
  };
  const add = {
    type: "add",
    id: "1",
    name: "Milk",
    quantity: null,
    pantryId: null,
  } as const;
  const list = applyAll(empty, [
    add,
    add,
    { type: "tick", id: "1", checked: true },
    {
      type: "meal",
      key: "egg",
      status: "got",
      dates: ["2030-01-01"],
      pantryId: null,
    },
    { type: "meal", key: "egg", status: null, dates: [], pantryId: null },
  ]);
  assert.deepEqual(
    list.items.map((i) => [i.name, i.checked]),
    [["Milk", true]],
  );
  assert.deepEqual(list.checks, []);
  const cleared = applyAll(list, [
    { type: "clear", itemIds: ["1"], mealKeys: [] },
  ]);
  assert.equal(cleared.items.length, 0);
});
