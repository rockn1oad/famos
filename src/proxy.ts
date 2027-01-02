import { NextResponse, type NextRequest } from "next/server";

import {
  COACH_COOKIE_DAYS,
  coachAllowed,
  coachCookieName,
  coachPasswordMatches,
  coachToken,
} from "@/lib/coach/auth";
import { coachLoginPage } from "@/lib/coach/login-page";
import { teamForPath } from "@/lib/coach/teams";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  // The coach pages are for people without an account: each team has a shared
  // password (a form on the page, or HTTP Basic auth) instead of the FamOS
  // sign-in.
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

    const password = process.env[team.passwordEnv];
    if (!password) {
      return coachLoginPage(team, "This page isn't set up yet.", 503);
    }

    // The form posts here.
    if (request.method === "POST" && pathname === `${team.path}/unlock`) {
      const form = await request.formData().catch(() => null);
      const given = String(form?.get("password") ?? "");
      if (coachPasswordMatches(given, password)) {
        const url = request.nextUrl.clone();
        url.pathname = team.path;
        url.search = "";
        const response = NextResponse.redirect(url, 303);
        response.cookies.set(
          coachCookieName(team),
          coachToken(team, password),
          {
            httpOnly: true,
            secure: request.nextUrl.protocol === "https:",
            sameSite: "lax",
            path: team.path,
            maxAge: COACH_COOKIE_DAYS * 24 * 60 * 60,
          },
        );
        return response;
      }
      // A short pause makes guessing passwords slow.
      await new Promise((resolve) => setTimeout(resolve, 600));
      return coachLoginPage(team, "That password didn't work. Try again.");
    }

    return coachAllowed(
      {
        authorization: request.headers.get("authorization"),
        cookie: request.cookies.get(coachCookieName(team))?.value,
      },
      team,
      password,
    )
      ? NextResponse.next()
      : coachLoginPage(team);
  }

  return updateSession(request);
}

export const config = {
  matcher: [
    // Run on everything except static files, the service worker and PWA assets.
    "/((?!_next/static|_next/image|serwist|favicon.ico|manifest.webmanifest|icons|~offline|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
