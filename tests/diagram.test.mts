import assert from "node:assert/strict";
import { test } from "node:test";

import {
  clampPoint,
  MAX_ITEMS,
  parseDiagram,
} from "../src/lib/coach/diagram.ts";

test("a good diagram comes back as it went in", () => {
  const d = {
    v: 1,
    rink: "half",
    items: [
      { id: "a", kind: "player", x: 120, y: 30 },
      {
        id: "b",
        kind: "line",
        style: "pass",
        a: { x: 120, y: 30 },
        b: { x: 150, y: 40 },
      },
    ],
  };
  assert.deepEqual(parseDiagram(d), d);
  assert.deepEqual(parseDiagram(JSON.stringify(d)), d);
});

test("nothing to draw, or nonsense, is null", () => {
  for (const bad of [
    null,
    undefined,
    "",
    "not json",
    5,
    {},
    { v: 2, items: [] },
    { v: 1, items: [] },
    { v: 1, items: "x" },
  ])
    assert.equal(parseDiagram(bad), null, String(bad));
});

test("bad items are dropped and coordinates are kept on the rink", () => {
  const d = parseDiagram({
    v: 1,
    items: [
      { id: "ok", kind: "cone", x: 999, y: -20 },
      { id: "bad kind", kind: "wizard", x: 1, y: 1 },
      { id: "bad x", kind: "player", x: "7", y: 1 },
      { kind: "line", style: "teleport", a: { x: 1, y: 1 }, b: { x: 2, y: 2 } },
      { kind: "line", style: "skate", a: { x: 1, y: 1 } },
    ],
  });
  assert.equal(d?.items.length, 1);
  assert.deepEqual(d?.items[0], { id: "ok", kind: "cone", x: 200, y: 0 });
});

test("a huge diagram is cut to the limit", () => {
  const items = Array.from({ length: 500 }, (_, i) => ({
    id: `p${i}`,
    kind: "puck",
    x: 5,
    y: 5,
  }));
  assert.equal(parseDiagram({ v: 1, items })?.items.length, MAX_ITEMS);
});

test("the half view keeps things on its half", () => {
  assert.deepEqual(clampPoint({ x: 20, y: 40 }, "half"), { x: 100, y: 40 });
  assert.deepEqual(clampPoint({ x: 20, y: 40 }, "full"), { x: 20, y: 40 });
});
