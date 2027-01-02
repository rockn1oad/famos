import { createHash, timingSafeEqual } from "node:crypto";

/** Where the coach page lives. */
export const COACH_PATH = "/u11-thompson";

/** True for the coach page however it is typed ("/U11 Thompson", "/u11%20thompson"). */
export function isCoachPath(pathname: string) {
  let path = pathname;
  try {
    path = decodeURIComponent(pathname);
  } catch {}
  path = path.toLowerCase().replace(/[\s_]+/g, "-");
  return path === COACH_PATH || path.startsWith(`${COACH_PATH}/`);
}

/**
 * Password for the coach pages (/u11-thompson), which are shared with people who
 * have no FamOS account. It is HTTP Basic auth: the browser shows its own
 * password box, any username works, and only the password is checked.
 *
 * The password lives in the COACH_PASSWORD environment variable (never in the
 * code). If it is not set, nobody gets in.
 */
export function coachAuthorized(
  authorization: string | null | undefined,
  expected = process.env.COACH_PASSWORD,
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
export function coachChallenge() {
  return new Response("Password needed.", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="Coaches", charset="UTF-8"',
      "Cache-Control": "no-store",
    },
  });
}
