import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { FormDialog } from "@/app/(app)/goalie/form-dialog";
import { SessionForm } from "@/app/(app)/goalie/forms";
import { GoalieHeader, Page } from "@/app/(app)/goalie/header";
import { GoalieHelmet } from "@/components/goalie/goalie-helmet";
import { PracticeBar } from "@/components/goalie/practice-bar";
import { Button } from "@/components/ui/button";
import { requireParent } from "@/lib/auth/dal";
import { buildBlocks, type DrillRow } from "@/lib/coach/plan";
import { TEAMS, teamBySlug } from "@/lib/coach/teams";
import { addDays, formatDay, formatTime, today } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Goalie practice" };

const DRILL =
  "drill:goalie_drills!goalie_session_drills_drill_id_family_id_fkey(name, focus, description, video_url, diagram)";
const GOALIE =
  "goalie_drill:goalie_drills!goalie_session_drills_goalie_drill_fkey(name, focus, description, video_url, diagram)";

function dayLabel(date: string, time: string | null, now: string) {
  const day =
    date === now
      ? "Today"
      : date === addDays(now, 1)
        ? "Tomorrow"
        : formatDay(date);
  return time ? `${day} · ${formatTime(time)}` : day;
}

// TODO (UX): a first design. Practices first, then the builder on each one.
export default async function GoaliePage() {
  await requireParent();
  const supabase = await createClient();
  const now = today();
  const [kids, sessions, rows] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, name:display_name")
      .eq("role", "kid")
      .order("display_name"),
    supabase
      .from("goalie_sessions")
      .select("*")
      .order("session_date", { ascending: false }),
    supabase
      .from("goalie_session_drills")
      .select(`id, session_id, minutes, ${DRILL}, ${GOALIE}`)
      .order("sort_order"),
  ]);
  const error = kids.error ?? sessions.error ?? rows.error;
  if (error) throw new Error(error.message);

  const practices = sessions.data!.map((s) => {
    const blocks = buildBlocks(
      rows.data!.filter((r) => r.session_id === s.id) as DrillRow[],
    );
    return {
      ...s,
      blocks,
      minutes: blocks.reduce((sum, b) => sum + b.minutes, 0),
      kid:
        teamBySlug(s.team)?.label ??
        kids.data!.find((k) => k.id === s.profile_id)?.name,
    };
  });
  const upcoming = practices
    .filter((p) => !p.done && p.session_date >= now)
    .sort((a, b) =>
      `${a.session_date} ${a.start_time ?? ""}`.localeCompare(
        `${b.session_date} ${b.start_time ?? ""}`,
      ),
    );
  const past = practices.filter((p) => !upcoming.includes(p));
  const [next, ...later] = upcoming;

  return (
    <Page>
      <GoalieHeader active="practices">
        {TEAMS.map((t) => (
          <Button key={t.slug} asChild size="sm" variant="outline">
            <a href={t.path} target="_blank" rel="noreferrer">
              {t.label} page <ExternalLink />
            </a>
          </Button>
        ))}
        <FormDialog title="Plan a practice" label="Plan a practice">
          <SessionForm people={kids.data!} today={now} />
        </FormDialog>
      </GoalieHeader>

      {!next ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
          No practice planned. Use “Plan a practice” to start one.
        </p>
      ) : (
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
            Next up
          </h2>
          <PracticeCard p={next} now={now} big />
        </section>
      )}

      {later.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
            Coming up
          </h2>
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {later.map((p) => (
              <li key={p.id}>
                <PracticeCard p={p} now={now} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {past.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
            Past practices
          </h2>
          <ul className="divide-y rounded-xl border bg-card">
            {past.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/goalie/${p.id}`}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-accent/40"
                >
                  <span className="w-28 font-medium">
                    {formatDay(p.session_date)}
                    {p.start_time && ` · ${formatTime(p.start_time)}`}
                  </span>
                  <span className="flex-1">
                    {p.title ?? "Practice"}
                    {p.kid && (
                      <span className="text-muted-foreground"> · {p.kid}</span>
                    )}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {p.minutes} min
                    {p.done && " · done"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  );
}

function PracticeCard({
  p,
  now,
  big,
}: {
  p: {
    id: string;
    session_date: string;
    start_time: string | null;
    title: string | null;
    notes: string | null;
    minutes: number;
    kid?: string;
    blocks: ReturnType<typeof buildBlocks>;
  };
  now: string;
  big?: boolean;
}) {
  const goalieBlocks = p.blocks.filter((b) => b.goalie).length;
  return (
    <Link
      href={`/goalie/${p.id}`}
      className={`flex h-full flex-col gap-3 rounded-xl border bg-card hover:bg-accent/40 ${
        big ? "p-6" : "p-4"
      }`}
    >
      <span className="flex flex-wrap items-baseline justify-between gap-x-4">
        <span className={big ? "text-2xl font-bold" : "text-lg font-semibold"}>
          {dayLabel(p.session_date, p.start_time, now)}
          {p.title && ` · ${p.title}`}
        </span>
        <span className="text-muted-foreground">
          {p.kid && `${p.kid} · `}
          {p.minutes} min · {p.blocks.length} blocks
        </span>
      </span>
      {p.blocks.length > 0 ? (
        <PracticeBar blocks={p.blocks} />
      ) : (
        <span className="text-sm text-muted-foreground">
          No drills yet. Open it to build the practice.
        </span>
      )}
      {big && p.blocks.length > 0 && (
        <span className="text-sm text-muted-foreground">
          {p.blocks.map((b) => b.name).join(" → ")}
        </span>
      )}
      {goalieBlocks > 0 && (
        <span className="flex items-center gap-1.5 text-sm font-medium text-[#c96a12]">
          <GoalieHelmet className="size-5" />
          Separate goalie work in {goalieBlocks}{" "}
          {goalieBlocks === 1 ? "block" : "blocks"}
        </span>
      )}
    </Link>
  );
}
