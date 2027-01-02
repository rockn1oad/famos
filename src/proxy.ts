import { NextResponse, type NextRequest } from "next/server";

import { coachAuthorized, coachChallenge } from "@/lib/coach/auth";
import { teamForPath } from "@/lib/coach/teams";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  // The coach pages are for people without an account: each team has a shared
  // password (HTTP Basic auth) instead of the FamOS sign-in.
  const { pathname } = request.nextUrl;
  const team = teamForPath(pathname);
  if (team) {
    // "/U11 Thompson" and "/u11%20thompson" go to the clean link. Only a
    // redirect: no data is sent before the password check.
    if (pathname !== team.path && !pathname.startsWith(`${team.path}/`)) {
      const url = request.nextUrl.clone();
      url.pathname = team.path;
      return NextResponse.redirect(url);
    }
    return coachAuthorized(
      request.headers.get("authorization"),
      process.env[team.passwordEnv],
    )
      ? NextResponse.next()
      : coachChallenge(team.label);
  }

  return updateSession(request);
}

export const config = {
  matcher: [
    // Run on everything except static files, the service worker and PWA assets.
    "/((?!_next/static|_next/image|serwist|favicon.ico|manifest.webmanifest|icons|~offline|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
