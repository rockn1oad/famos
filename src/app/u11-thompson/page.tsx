import type { Metadata } from "next";
import { headers } from "next/headers";

import { coachAuthorized } from "@/lib/coach/auth";
import { addDays, formatDay, today } from "@/lib/dates";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = {
  title: "Practice plan",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

/**
 * The next practice, for the coaches. No FamOS account: src/proxy.ts asks for
 * the shared password (COACH_PASSWORD), and this page checks it again.
 *
 * It reads with the admin client (no signed-in user), so it selects only what
 * coaches should see: the date, title, notes and the drills. Not who it is
 * for, and nothing else in the database.
 *
 * TODO (UX): plain working starter.
 */
export default async function CoachPage() {
  const allowed = coachAuthorized((await headers()).get("authorization"));
  if (!allowed) {
    // The proxy already answered; this is the belt to its braces.
    throw new Error("Not authorized.");
  }

  const supabase = createAdminClient();
  const { data: sessions, error } = await supabase
    .from("goalie_sessions")
    .select("id, session_date, title, notes")
    .eq("done", false)
    .gte("session_date", today())
    .lte("session_date", addDays(today(), 60))
    .order("session_date")
    .limit(5);
  if (error) throw new Error(error.message);

  const ids = sessions.map((s) => s.id);
  const { data: rows, error: rowsError } = ids.length
    ? await supabase
        .from("goalie_session_drills")
        .select(
          "session_id, minutes, sort_order, drill:goalie_drills(name, focus, description, video_url)",
        )
        .in("session_id", ids)
        .order("sort_order")
    : { data: [], error: null };
  if (rowsError) throw new Error(rowsError.message);

  const [next, ...later] = sessions;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 p-4 md:p-8">
      <h1 className="text-3xl font-bold tracking-tight">Practice plan</h1>

      {next ? (
        <Practice
          heading="Next practice"
          session={next}
          rows={rows!.filter((r) => r.session_id === next.id)}
        />
      ) : (
        <p className="text-muted-foreground">
          No practice is planned yet. Check back soon.
        </p>
      )}

      {later.length > 0 && (
        <section className="flex flex-col gap-6">
          <h2 className="text-xl font-semibold">Coming up after that</h2>
          {later.map((s) => (
            <Practice
              key={s.id}
              session={s}
              rows={rows!.filter((r) => r.session_id === s.id)}
            />
          ))}
        </section>
      )}
    </main>
  );
}

type Row = {
  session_id: string;
  minutes: number;
  drill: {
    name: string;
    focus: string | null;
    description: string | null;
    video_url: string | null;
  } | null;
};

function Practice({
  heading,
  session,
  rows,
}: {
  heading?: string;
  session: { session_date: string; title: string | null; notes: string | null };
  rows: Row[];
}) {
  const total = rows.reduce((sum, r) => sum + r.minutes, 0);
  return (
    <article className="flex flex-col gap-3">
      {heading && (
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {heading}
        </p>
      )}
      <h2 className="text-2xl font-semibold">
        {formatDay(session.session_date)}
        {session.title && ` · ${session.title}`}
      </h2>
      {total > 0 && <p className="text-muted-foreground">{total} minutes</p>}
      {session.notes && <p className="whitespace-pre-line">{session.notes}</p>}
      <ol className="flex flex-col gap-3">
        {rows.map((r, i) => (
          <li key={i} className="rounded-lg border p-3">
            <p className="font-medium">
              {r.drill?.name} · {r.minutes} min
              {r.drill?.focus && (
                <span className="text-muted-foreground">
                  {" "}
                  · {r.drill.focus}
                </span>
              )}
            </p>
            {r.drill?.description && (
              <p className="text-sm whitespace-pre-line text-muted-foreground">
                {r.drill.description}
              </p>
            )}
            {r.drill?.video_url && (
              <a
                href={r.drill.video_url}
                target="_blank"
                rel="noreferrer"
                className="text-sm underline"
              >
                Watch
              </a>
            )}
          </li>
        ))}
      </ol>
    </article>
  );
}
