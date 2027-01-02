import { existsSync } from "node:fs";
import { join } from "node:path";

import { Barlow_Condensed } from "next/font/google";
import { cookies, headers } from "next/headers";

import { Practice } from "@/components/coach/practice";
import { coachAllowed, coachCookieName } from "@/lib/coach/auth";
import { buildBlocks, type DrillRow } from "@/lib/coach/plan";
import type { Team } from "@/lib/coach/teams";
import { addDays, formatTime, today } from "@/lib/dates";
import { createAdminClient } from "@/lib/supabase/admin";

const font = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

function weekday(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "UTC",
    weekday: "long",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/**
 * A team's coach page: its next practice. No FamOS account: src/proxy.ts asks
 * for the team's shared password, and this checks it again.
 *
 * It reads with the admin client (no signed-in user), so it selects only what
 * coaches should see: the date, title, notes and the drills, for this team's
 * practices only. Nothing else in the database.
 *
 * TODO (UX): plain working version of Denis's mockups.
 */
export async function TeamPage({ team }: { team: Team }) {
  const [requestHeaders, cookieStore] = await Promise.all([
    headers(),
    cookies(),
  ]);
  if (
    !coachAllowed(
      {
        authorization: requestHeaders.get("authorization"),
        cookie: cookieStore.get(coachCookieName(team))?.value,
      },
      team,
      process.env[team.passwordEnv],
    )
  ) {
    // The proxy already answered; this is the belt to its braces.
    throw new Error("Not authorized.");
  }

  const supabase = createAdminClient();
  const now = today();
  const { data: sessions, error } = await supabase
    .from("goalie_sessions")
    .select("id, session_date, start_time, title, notes")
    .eq("team", team.slug)
    .eq("done", false)
    .gte("session_date", now)
    .lte("session_date", addDays(now, 60))
    .order("session_date")
    .order("start_time", { nullsFirst: false })
    .limit(1);
  if (error) throw new Error(error.message);

  const next = sessions[0];
  let rows: DrillRow[] = [];
  if (next) {
    const { data, error: rowsError } = await supabase
      .from("goalie_session_drills")
      .select(
        "id, minutes, drill:goalie_drills!goalie_session_drills_drill_id_family_id_fkey(name, focus, description, video_url, video_path, diagram), goalie_drill:goalie_drills!goalie_session_drills_goalie_drill_fkey(name, focus, description, video_url, video_path, diagram)",
      )
      .eq("session_id", next.id)
      .order("sort_order");
    if (rowsError) throw new Error(rowsError.message);
    rows = data;
  }

  // Coaches have no account, so each uploaded video gets a link that works for
  // a few hours (long enough for a practice). Only this practice's videos.
  const blocks = buildBlocks(rows);
  const paths = blocks.flatMap((b) =>
    [b.videoPath, b.goalie?.videoPath].filter((v): v is string => !!v),
  );
  const links = new Map<string, string>();
  if (paths.length > 0) {
    const { data } = await supabase.storage
      .from("drill-videos")
      .createSignedUrls(paths, 6 * 60 * 60);
    for (const s of data ?? []) {
      if (s.path && s.signedUrl) links.set(s.path, s.signedUrl);
    }
  }
  const playable = blocks.map((b) => ({
    ...b,
    videoSrc: b.videoPath ? (links.get(b.videoPath) ?? null) : null,
    goalie: b.goalie
      ? {
          ...b.goalie,
          videoSrc: b.goalie.videoPath
            ? (links.get(b.goalie.videoPath) ?? null)
            : null,
        }
      : null,
  }));

  const logo = existsSync(join(process.cwd(), "public", team.logo))
    ? team.logo
    : null;

  return (
    <div className={`${font.className} flex min-h-dvh flex-1 flex-col`}>
      {next ? (
        <Practice
          team={team.name}
          day={
            next.start_time
              ? `${weekday(next.session_date)} ${formatTime(next.start_time)}`
              : weekday(next.session_date)
          }
          title={
            next.session_date === now
              ? `Today: ${next.title ?? "practice"}`
              : (next.title ?? "Practice")
          }
          notes={next.notes}
          logo={logo}
          blocks={playable}
        />
      ) : (
        <main className="flex flex-1 flex-col gap-2 bg-[#0f1a3a] p-8 text-white">
          <h1 className="text-4xl font-bold">{team.name}</h1>
          <p className="text-xl text-[#c7d0e5]">
            No practice is planned yet. Check back soon.
          </p>
        </main>
      )}
    </div>
  );
}
