import type { Metadata } from "next";
import Link from "next/link";

import { NoteForm } from "@/app/(app)/focus/note-form";
import { requireParent } from "@/lib/auth/dal";
import { formatDay, today } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Focus notes" };

const AREAS = [
  "Skating",
  "Shooting",
  "Passing",
  "Positioning",
  "Hockey sense",
  "Rebounds",
  "Movement",
  "Tracking",
  "Puck handling",
  "Fitness",
  "Mindset",
];
const RANK: Record<string, number> = { high: 0, medium: 1, low: 2 };

// TODO (UX): plain working starter.
export default async function FocusPage({
  searchParams,
}: {
  searchParams: Promise<{ person?: string }>;
}) {
  await requireParent();
  const params = await searchParams;
  const supabase = await createClient();
  const kids = await supabase
    .from("profiles")
    .select("id, name:display_name")
    .eq("role", "kid")
    .order("display_name");
  if (kids.error) throw new Error(kids.error.message);
  const person = kids.data.find((k) => k.id === params.person) ?? kids.data[0];

  // Never listed across kids.
  const notes = person
    ? await supabase
        .from("focus_notes")
        .select("*")
        .eq("profile_id", person.id)
        .order("note_date", { ascending: false })
        .order("created_at", { ascending: false })
    : null;
  if (notes?.error) throw new Error(notes.error.message);
  const all = notes?.data ?? [];
  const open = all.filter((n) => n.status !== "solved");
  const areas = [
    ...new Set([...AREAS, ...all.flatMap((n) => (n.area ? [n.area] : []))]),
  ];

  const groups = [
    { title: "To sort", items: open.filter((n) => !n.area) },
    ...[...new Set(open.flatMap((n) => (n.area ? [n.area] : [])))]
      .sort()
      .map((area) => ({
        title: area,
        items: open
          .filter((n) => n.area === area)
          .sort(
            (a, b) =>
              (RANK[a.priority ?? ""] ?? 3) - (RANK[b.priority ?? ""] ?? 3),
          ),
      })),
    { title: "Solved", items: all.filter((n) => n.status === "solved") },
  ].filter((g) => g.items.length);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/" className="text-sm text-muted-foreground">
        ← Home
      </Link>
      <h1 className="text-2xl font-semibold">Areas to work on</h1>
      <p className="text-sm text-muted-foreground">
        Only parents see these notes.
      </p>
      <nav className="flex gap-3 text-sm">
        {kids.data.map((k) => (
          <Link
            key={k.id}
            href={`/focus?person=${k.id}`}
            className={k.id === person?.id ? "font-semibold" : "underline"}
          >
            {k.name}
          </Link>
        ))}
      </nav>

      {person && (
        <NoteForm
          key={person.id}
          person={person.id}
          areas={areas}
          today={today()}
        />
      )}
      {person && all.length === 0 && <p>No notes yet for {person.name}.</p>}

      {groups.map((g) => (
        <section key={g.title}>
          <h2 className="font-medium">
            {g.title} · {g.items.length}
          </h2>
          <ul className="divide-y">
            {g.items.map((n) => (
              <li key={n.id} className="py-2">
                <details>
                  <summary>
                    {n.kind === "talk" ? "Talk" : "Practise"}: {n.body}
                    <span className="text-sm text-muted-foreground">
                      {" "}
                      · {formatDay(n.note_date)}
                      {n.priority && ` · ${n.priority}`}
                      {n.status !== "new" && ` · ${n.status}`}
                    </span>
                  </summary>
                  <NoteForm
                    person={person.id}
                    note={n}
                    areas={areas}
                    today={today()}
                  />
                </details>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
