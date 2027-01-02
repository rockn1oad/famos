/**
 * The teams that get a coach page. Each has its own address, its own password
 * (an environment variable, never in the code) and its own logo.
 *
 * To add a team: add it here, add a folder under src/app/ with a page.tsx
 * like u11-thompson's, and set its password variable.
 */
export const TEAMS = [
  {
    slug: "u11-thompson",
    path: "/u11-thompson",
    /** In the "For" list and on tabs. */
    label: "U11 Thompson",
    /** The heading on the coach page. */
    name: "Lewisville Lightning U11C",
    passwordEnv: "THOMPSON_PASSWORD",
    /** Put the file in public/ and it shows on the coach page. */
    logo: "/u11-thompson-logo.png",
  },
  {
    slug: "u13-maltais",
    path: "/u13-maltais",
    label: "U13 Maltais",
    name: "U13 Maltais",
    passwordEnv: "MALTAIS_PASSWORD",
    logo: "/u13-maltais-logo.png",
  },
] as const;

export type Team = (typeof TEAMS)[number];

export function teamBySlug(slug: string | null | undefined): Team | undefined {
  return TEAMS.find((t) => t.slug === slug);
}

/** The team a path belongs to, however it is typed ("/U13 Maltais", "/u13%20maltais/"). */
export function teamForPath(pathname: string): Team | undefined {
  let path = pathname;
  try {
    path = decodeURIComponent(pathname);
  } catch {}
  path = path.toLowerCase().replace(/[\s_]+/g, "-");
  return TEAMS.find((t) => path === t.path || path.startsWith(`${t.path}/`));
}
