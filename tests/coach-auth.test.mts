import assert from "node:assert/strict";
import { test } from "node:test";

import { coachAuthorized } from "../src/lib/coach/auth.ts";

const basic = (user: string, pass: string) =>
  "Basic " + Buffer.from(`${user}:${pass}`).toString("base64");

test("the right password gets in, with any username", () => {
  assert.equal(coachAuthorized(basic("coach", "lightning"), "lightning"), true);
  assert.equal(coachAuthorized(basic("", "lightning"), "lightning"), true);
});

test("a wrong or missing password does not", () => {
  assert.equal(coachAuthorized(basic("coach", "thunder"), "lightning"), false);
  assert.equal(coachAuthorized(basic("coach", ""), "lightning"), false);
  assert.equal(coachAuthorized(null, "lightning"), false);
  assert.equal(coachAuthorized("Bearer lightning", "lightning"), false);
  assert.equal(coachAuthorized("Basic !!!", "lightning"), false);
});

test("with no password configured, nobody gets in", () => {
  assert.equal(coachAuthorized(basic("coach", ""), ""), false);
  assert.equal(coachAuthorized(basic("coach", "x"), undefined), false);
});

test("each team's page answers to however the name is typed", async () => {
  const { teamForPath } = await import("../src/lib/coach/teams.ts");
  for (const p of [
    "/u11-thompson",
    "/U11 Thompson",
    "/U11%20Thompson",
    "/u11-thompson/",
  ])
    assert.equal(teamForPath(p)?.slug, "u11-thompson", p);
  for (const p of ["/u13-maltais", "/U13 Maltais", "/u13%20maltais"])
    assert.equal(teamForPath(p)?.slug, "u13-maltais", p);
  for (const p of ["/coach", "/", "/u11", "/meals", "/goalie"])
    assert.equal(teamForPath(p), undefined, p);
});
