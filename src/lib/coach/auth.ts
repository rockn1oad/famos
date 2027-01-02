import { createHash, createHmac, timingSafeEqual } from "node:crypto";

import type { Team } from "./teams.ts";

/**
 * Passwords for the coach pages (see teams.ts), which are shared with people
 * who have no FamOS account. Each team's password lives in its own
 * environment variable (never in the code). If one is not set, nobody gets
 * into that team's page.
 *
 * Two ways in:
 * - the password form on the page, which sets a cookie for 30 days (works in
 *   every browser, including the ones inside Messenger, Facebook and texts);
 * - HTTP Basic auth (any username, the password as the password), for links
 *   like https://coach:password@site/u11-thompson and for tools like curl.
 */

/** Compare without leaking the password's length or where it differs. */
export function coachPasswordMatches(
  given: string,
  expected: string | undefined,
) {
  if (!expected) return false;
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export function coachAuthorized(
  authorization: string | null | undefined,
  expected: string | undefined,
) {
  if (!expected || !authorization) return false;
  const [scheme, encoded] = authorization.split(" ");
  if (scheme?.toLowerCase() !== "basic" || !encoded) return false;

  const decoded = Buffer.from(encoded, "base64").toString("utf8");
  const colon = decoded.indexOf(":");
  if (colon < 0) return false;
  return coachPasswordMatches(decoded.slice(colon + 1), expected);
}

export const COACH_COOKIE_DAYS = 30;

export const coachCookieName = (team: Pick<Team, "slug">) =>
  `coach_${team.slug.replaceAll("-", "_")}`;

/**
 * What the cookie holds: a keyed hash of the team, using the password as the
 * key. It can't be made without the password, belongs to one team, and stops
 * working the moment the password is changed.
 */
export function coachToken(team: Pick<Team, "slug">, password: string) {
  return createHmac("sha256", password).update(team.slug).digest("hex");
}

export function coachCookieValid(
  cookie: string | undefined,
  team: Pick<Team, "slug">,
  expected: string | undefined,
) {
  if (!expected || !cookie) return false;
  return coachPasswordMatches(cookie, coachToken(team, expected));
}

/** Is this request allowed into the team's page? */
export function coachAllowed(
  request: { authorization?: string | null; cookie?: string },
  team: Team,
  expected: string | undefined,
) {
  return (
    coachAuthorized(request.authorization, expected) ||
    coachCookieValid(request.cookie, team, expected)
  );
}
