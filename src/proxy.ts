import { NextResponse, type NextRequest } from "next/server";

import {
  COACH_PATH,
  coachAuthorized,
  coachChallenge,
  isCoachPath,
} from "@/lib/coach/auth";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  // The coach pages are for people without an account: a shared password
  // (HTTP Basic auth) instead of the FamOS sign-in.
  const { pathname } = request.nextUrl;
  if (isCoachPath(pathname)) {
    // "/U11 Thompson" and "/u11%20thompson" go to the clean link. Only a
    // redirect: no data is sent before the password check.
    if (pathname !== COACH_PATH && !pathname.startsWith(`${COACH_PATH}/`)) {
      const url = request.nextUrl.clone();
      url.pathname = COACH_PATH;
      return NextResponse.redirect(url);
    }
    return coachAuthorized(request.headers.get("authorization"))
      ? NextResponse.next()
      : coachChallenge();
  }

  return updateSession(request);
}

export const config = {
  matcher: [
    // Run on everything except static files, the service worker and PWA assets.
    "/((?!_next/static|_next/image|serwist|favicon.ico|manifest.webmanifest|icons|~offline|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
