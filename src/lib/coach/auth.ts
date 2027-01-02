import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Passwords for the coach pages (see teams.ts), which are shared with people
 * who have no FamOS account. It is HTTP Basic auth: the browser shows its own
 * password box, any username works, and only the password is checked.
 *
 * Each team's password lives in its own environment variable (never in the
 * code). If one is not set, nobody gets into that team's page.
 */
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
  const given = decoded.slice(colon + 1);

  // Compare hashes so the length of the password doesn't leak.
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

/** The answer that makes the browser ask for the password. */
export function coachChallenge(realm: string) {
  return new Response("Password needed.", {
    status: 401,
    headers: {
      // A realm per team, so each team's password is remembered separately.
      "WWW-Authenticate": `Basic realm="${realm}", charset="UTF-8"`,
      "Cache-Control": "no-store",
    },
  });
}
