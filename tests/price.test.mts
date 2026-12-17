// Unit tests for the price book logic: npm test
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  dealInfo,
  priceFinder,
  unitPrice,
  type PriceEntry,
} from "../src/lib/prices/price.ts";

let n = 0;
const entry = (
  item_name: string,
  price: number,
  noted_on: string,
  extra: Partial<PriceEntry> = {},
): PriceEntry => ({
  id: String(++n),
  item_name,
  store: "Costco",
  price,
  size: null,
  on_sale: false,
  price_only: false,
  noted_on,
  created_at: `${noted_on}T00:00:${String(n).padStart(2, "0")}`,
  ...extra,
});

test("unit prices from written sizes", () => {
  assert.equal(unitPrice({ price: 5, size: "2 kg" }).value, 0.25);
  assert.equal(unitPrice({ price: 2, size: "500 mL" }).label, "per 100 mL");
  assert.deepEqual(unitPrice({ price: 12, size: "12-pack" }), {
    value: 1,
    label: "per pack",
  });
  assert.deepEqual(unitPrice({ price: 3, size: null }), {
    value: 3,
    label: "each",
  });
});

test("a good deal needs two others and 10% under their average", () => {
  const all = [
    entry("Eggs", 10, "2026-01-01"),
    entry("Eggs", 10, "2026-02-01"),
    entry("Eggs", 8, "2026-03-01"),
  ];
  assert.equal(dealInfo(all[2], all).percentBelow, 20);
  assert.equal(dealInfo(all[0], all).percentBelow, null);
  assert.equal(dealInfo(all[2], [all[0], all[2]]).percentBelow, null);
});

test("finds by exact name, link, then the single loose match", () => {
  const find = priceFinder(
    [
      entry("Lean Ground Beef", 20, "2026-01-01"),
      entry("Kirkland Unsalted Mixed Nuts", 15, "2026-01-01"),
      entry("Hot Dog Buns", 4, "2026-01-01"),
      entry("Greek Yogurt", 6, "2026-01-01"),
      entry("Vanilla Yogurt", 5, "2026-01-01"),
    ],
    [{ name: "Hamburger", price_name: "lean ground beef" }],
  );
  assert.equal(find("hamburger")?.price, 20);
  assert.equal(find("Mixed Nuts (Costco)")?.price, 15);
  assert.equal(find("Hot Dogs"), null);
  assert.equal(find("Yogurt"), null); // two candidates
});

test("change compares with an earlier purchase, not a seen price", () => {
  const find = priceFinder(
    [
      entry("Milk", 5, "2026-01-01"),
      entry("Milk", 9, "2026-02-01", { price_only: true }),
      entry("Milk", 6, "2026-03-01"),
    ],
    [],
  );
  assert.equal(find("Milk")?.change, 1);
});
