// Unit tests for the Costco receipt parser (made-up receipt): npm test
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  guessCategory,
  parseCostcoReceipt,
} from "../src/lib/receipts/costco.ts";

const receipt = `
Orders   &   Purchases
07/14/2026
1111   KS   ORG   GRNLA   12.99   N
2 @ 4.50
2222 AVOCADOS 9.00 N
3333 10KG FLOUR 11.49 N
4444 SPARKLING WTR 7.99 Y
9001 TPD/3333 2.00-
9002 DEPOSI T/4444 1.20
SUBTOTAL 40.67
TAX 1.38
**** TOTAL 42.05
`;

test("items, quantities, discounts, deposits and totals", () => {
  const parsed = parseCostcoReceipt(receipt);
  assert.equal(parsed.date, "2026-07-14");
  assert.deepEqual(parsed.items, [
    { name: "KS ORG GRNLA", price: 12.99, size: null },
    { name: "AVOCADOS", price: 9, size: "2 ct" },
    { name: "10KG FLOUR", price: 9.49, size: null },
    { name: "SPARKLING WTR", price: 9.19, size: null },
  ]);
  assert.deepEqual(
    [parsed.subtotal, parsed.tax, parsed.total],
    [40.67, 1.38, 42.05],
  );
  const sum = parsed.items.reduce((s, i) => s + i.price, 0);
  assert.ok(Math.abs(sum - parsed.subtotal!) < 0.005);
});

test("something that isn't a receipt", () => {
  const parsed = parseCostcoReceipt("Hello\nworld");
  assert.deepEqual([parsed.date, parsed.items.length], [null, 0]);
});

test("category guesses", () => {
  assert.equal(guessCategory("Avocados"), "produce");
  assert.equal(guessCategory("Vanilla Extract"), "pantry");
});

test("discounts written with a bare slash, and ones that name no item", () => {
  const parsed = parseCostcoReceipt(`
07/14/2026
1111 CROISSANT 16.99 N
2222 CASHMERE TP 26.99 N
3333 CHED SLICES 9.99 N
407206 / 1111 3.50-
407611 /3333 2.00-
397252 / MULTIPLE 5.50-
SUBTOTAL 42.97
`);
  assert.deepEqual(
    parsed.items.map((i) => i.price),
    [13.49, 26.99, 7.99],
  );
  assert.deepEqual(parsed.loose, [{ ref: "MULTIPLE", amount: -5.5 }]);
});
