import assert from "node:assert/strict";
import { test } from "node:test";

import { pickFromPantry } from "../src/lib/meals/suggest.ts";
import {
  locationFor,
  mergePantry,
  placement,
} from "../src/lib/receipts/pantry.ts";

test("where things go", () => {
  assert.deepEqual(placement("KS CHICKEN BREAST"), {
    place: "fridge",
    perishable: true,
  });
  assert.deepEqual(placement("Basmati Rice"), {
    place: "pantry",
    perishable: false,
  });
  assert.equal(placement("PAPER TOWEL 12 CT").place, "household");
  assert.deepEqual(placement("Cheddar Cheese"), {
    place: "fridge",
    perishable: false,
  });
});

test("Costco's shortened names", () => {
  assert.equal(placement("B/S BREASTS").place, "fridge");
  assert.equal(placement("UNSALTED BTR").place, "fridge");
  assert.equal(placement("COVE KOMBUCH").place, "fridge");
  assert.equal(placement("CASHMERE TP").place, "household");
  assert.equal(placement('3/8" FRIES').place, "freezer");
  assert.equal(placement("HEAVENLYHUNK").place, "freezer");
  assert.equal(placement("MED CHEDDAR").place, "fridge");
  assert.equal(placement("BLACK PEPPER").place, "pantry");
  assert.equal(placement("BELL PEPPERS 6 CT").place, "fridge");
  assert.equal(placement("POTATO CHIPS 18 BAG").place, "pantry");
});

test("the family's own locations are used", () => {
  const locations = [
    { id: "a", label: "Second Fridge" },
    { id: "b", label: "Fridge" },
    { id: "c", label: "Kitchen Pantry" },
    { id: "d", label: "Cleaning & House Supplies" },
  ];
  assert.equal(locationFor(locations, "fridge"), "b");
  assert.equal(locationFor(locations, "pantry"), "c");
  assert.equal(locationFor(locations, "household"), "d");
  assert.equal(locationFor([{ id: "z", label: "Shed" }], "fridge"), "z");
  assert.equal(locationFor([], "fridge"), null);
});

test("new items are added, known ones restocked, repeats counted once", () => {
  const item = (name: string, quantity: string | null = null) => ({
    name,
    quantity,
    locationId: "l",
    perishable: false,
  });
  const { add, restock } = mergePantry(
    [
      { id: "1", name: "Eggs" },
      { id: "2", name: "Basmati rice" },
    ],
    [
      item("Egg", "2 ct"),
      item("Greek Yogurt"),
      item("greek yogurt"),
      item("Rice, basmati"),
    ],
  );
  assert.deepEqual(
    add.map((i) => i.name),
    ["Greek Yogurt", "Rice, basmati"],
  );
  assert.deepEqual(restock, [{ id: "1", quantity: "2 ct" }]);
});

test("dinners come from the best matches, once each, and only good ones", () => {
  const r = (id: string, have: number, total: number) => ({
    recipe: { id },
    have,
    total,
  });
  const ranked = [r("a", 5, 5), r("b", 4, 5), r("c", 2, 5), r("d", 3, 5)];
  const picks = pickFromPantry(
    ranked,
    ["mon", "tue", "wed", "thu"],
    new Set(["b"]),
  );
  assert.deepEqual(
    picks.map((p) => [p.date, p.recipeId]),
    [
      ["mon", "a"],
      ["tue", "d"],
    ],
  );
});
