import assert from "node:assert/strict";
import { test } from "node:test";

import {
  parseIngredient,
  parsePastedRecipe,
} from "../src/lib/recipes/paste.ts";

test("quantities and units", () => {
  assert.deepEqual(parseIngredient("1 tbsp kosher salt"), {
    quantity: "1 tbsp",
    name: "kosher salt",
  });
  assert.deepEqual(parseIngredient("½ cup apple cider vinegar"), {
    quantity: "½ cup",
    name: "apple cider vinegar",
  });
  assert.deepEqual(parseIngredient("1 1/2 cups flour"), {
    quantity: "1 1/2 cups",
    name: "flour",
  });
  assert.deepEqual(parseIngredient("4–5 lb pork shoulder"), {
    quantity: "4–5 lb",
    name: "pork shoulder",
  });
  assert.deepEqual(parseIngredient("1 chopped onion"), {
    quantity: "1",
    name: "chopped onion",
  });
  assert.deepEqual(parseIngredient("Salt to taste"), {
    quantity: "",
    name: "Salt to taste",
  });
});

test("a typical pasted recipe", () => {
  const r =
    parsePastedRecipe(`Slow-cooker pulled pork takes about 15 minutes of prep and 8–10 hours on low.

Ingredients

• Pork: 4–5 lb pork shoulder / pork butt (boneless or bone-in), trimmed or halved if needed
• Rub & aromatics: 1 tbsp kosher salt, 1 tbsp brown sugar, 1 tbsp paprika (or chili powder), 1 chopped onion
• To serve: Hamburger buns (toasted with butter, optional) and coleslaw

Directions

1. Rub the pork.
2. Cook on LOW.

Quick Notes & Variations

• Oven: bake at 300°F.`);
  assert.equal(r.name, "");
  assert.equal(r.prepMinutes, 15);
  assert.deepEqual(
    r.ingredients.map((i) => [i.section, i.quantity, i.name]),
    [
      [
        "Pork",
        "4–5 lb",
        "pork shoulder / pork butt (boneless or bone-in), trimmed or halved if needed",
      ],
      ["Rub & aromatics", "1 tbsp", "kosher salt"],
      ["Rub & aromatics", "1 tbsp", "brown sugar"],
      ["Rub & aromatics", "1 tbsp", "paprika (or chili powder)"],
      ["Rub & aromatics", "1", "chopped onion"],
      [
        "To serve",
        "",
        "Hamburger buns (toasted with butter, optional) and coleslaw",
      ],
    ],
  );
  assert.equal(
    r.instructions,
    "1. Rub the pork.\n2. Cook on LOW.\n\nQuick Notes & Variations:\n- Oven: bake at 300°F.",
  );
});

test("title, servings, sections on their own line, bare ingredient list", () => {
  const r = parsePastedRecipe(`Easy Pancakes
Serves 6
Ingredients
- 1½ cups flour
For the sauce:
- 2 tbsp butter
Instructions
Whisk. Pour. Flip.`);
  assert.equal(r.name, "Easy Pancakes");
  assert.equal(r.servings, 6);
  assert.deepEqual(r.ingredients, [
    { section: "", quantity: "1½ cups", name: "flour" },
    { section: "sauce", quantity: "2 tbsp", name: "butter" },
  ]);
  assert.equal(r.instructions, "Whisk. Pour. Flip.");
  const bare = parsePastedRecipe("2 cups rice\n1 can beans");
  assert.equal(bare.ingredients.length, 2);
});
