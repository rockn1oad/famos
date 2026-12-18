import type { Metadata } from "next";
import Link from "next/link";

import {
  DrillForm,
  ResourceForm,
  SessionDrillForm,
  SessionForm,
} from "@/app/(app)/goalie/forms";
import { requireParent } from "@/lib/auth/dal";
import { formatDay, today } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Goalie practice" };

// TODO (UX): plain working starter.
export default async function GoaliePage() {
  await requireParent();
  const supabase = await createClient();
  const [kids, drills, resources, sessions, rows] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, name:display_name")
      .eq("role", "kid")
      .order("display_name"),
    supabase
      .from("goalie_drills")
      .select("*")
      .order("active", { ascending: false })
      .order("focus")
      .order("name"),
    supabase
      .from("goalie_resources")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("goalie_sessions")
      .select("*")
      .order("done")
      .order("session_date", { ascending: false }),
    supabase.from("goalie_session_drills").select("*").order("sort_order"),
  ]);
  const error =
    kids.error ??
    drills.error ??
    resources.error ??
    sessions.error ??
    rows.error;
  if (error) throw new Error(error.message);
  const name = (id: string) => kids.data!.find((k) => k.id === id)?.name;

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-6">
      <Link href="/" className="text-sm text-muted-foreground">
        ← Home
      </Link>
      <h1 className="text-2xl font-semibold">Goalie practice</h1>

      <section>
        <h2 className="font-medium">Practices</h2>
        <details>
          <summary>Plan a practice</summary>
          <SessionForm people={kids.data!} today={today()} />
        </details>
        <ul className="divide-y">
          {sessions.data!.map((s) => {
            const mine = rows.data!.filter((r) => r.session_id === s.id);
            return (
              <li key={s.id} className="py-2">
                <details>
                  <summary>
                    {formatDay(s.session_date)} · {name(s.profile_id)}
                    {s.title && ` · ${s.title}`} ·{" "}
                    {mine.reduce((sum, r) => sum + r.minutes, 0)} min
                    {s.done && " · done"}
                  </summary>
                  <ol className="list-decimal pt-2 pl-5 text-sm">
                    {mine.map((r) => {
                      const d = drills.data!.find((x) => x.id === r.drill_id);
                      return (
                        <li key={r.id}>
                          {d?.name} · {r.minutes} min
                          {d?.description && (
                            <p className="text-muted-foreground">
                              {d.description}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                  <h3 className="pt-3 text-sm font-medium">Change drills</h3>
                  {mine.map((r) => (
                    <SessionDrillForm
                      key={r.id}
                      session={s.id}
                      row={r}
                      drills={drills.data!}
                    />
                  ))}
                  <SessionDrillForm
                    session={s.id}
                    drills={drills.data!.filter((d) => d.active)}
                    next={(mine.at(-1)?.sort_order ?? 0) + 1}
                  />
                  <SessionForm
                    session={s}
                    people={kids.data!}
                    today={today()}
                  />
                </details>
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <h2 className="font-medium">Drills</h2>
        <details>
          <summary>Add a drill</summary>
          <DrillForm />
        </details>
        <ul className="divide-y">
          {drills.data!.map((d) => (
            <li key={d.id} className="py-2">
              <details>
                <summary>
                  {d.name} · {d.minutes} min{d.focus && ` · ${d.focus}`}
                  {!d.active && " · archived"}
                </summary>
                {d.video_url && (
                  <a
                    href={d.video_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm underline"
                  >
                    Watch
                  </a>
                )}
                <DrillForm drill={d} />
              </details>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="font-medium">Saved links</h2>
        <details>
          <summary>Add a link</summary>
          <ResourceForm />
        </details>
        <ul className="divide-y">
          {resources.data!.map((r) => (
            <li key={r.id} className="py-2">
              <a
                href={r.url}
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                {r.title}
              </a>
              {r.notes && (
                <p className="text-sm text-muted-foreground">{r.notes}</p>
              )}
              <details>
                <summary className="text-sm">Edit</summary>
                <ResourceForm resource={r} />
              </details>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
