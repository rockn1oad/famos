import { Video } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { FormDialog } from "@/app/(app)/goalie/form-dialog";
import { DrillForm } from "@/app/(app)/goalie/forms";
import { GoalieHeader, Page } from "@/app/(app)/goalie/header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RinkDiagram } from "@/components/goalie/rink-diagram";
import { requireParent } from "@/lib/auth/dal";
import { parseDiagram } from "@/lib/coach/diagram";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Goalie drills" };

// TODO (UX): a first design.
export default async function DrillsPage({
  searchParams,
}: PageProps<"/goalie/drills">) {
  await requireParent();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const focus = typeof params.focus === "string" ? params.focus : "";

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("goalie_drills")
    .select("*")
    .order("active", { ascending: false })
    .order("focus")
    .order("name");
  if (error) throw new Error(error.message);

  // Links to play the uploaded videos in the edit dialogs (good for an hour).
  const videoPaths = data.flatMap((d) => (d.video_path ? [d.video_path] : []));
  const signed =
    videoPaths.length > 0
      ? await supabase.storage
          .from("drill-videos")
          .createSignedUrls(videoPaths, 3600)
      : { data: [] };
  const videoSrc = new Map(
    (signed.data ?? []).flatMap((s) =>
      s.path && s.signedUrl ? [[s.path, s.signedUrl] as const] : [],
    ),
  );

  const focuses = [
    ...new Set(data.map((d) => d.focus).filter(Boolean)),
  ] as string[];
  const shown = data.filter(
    (d) =>
      (!focus || d.focus === focus) &&
      `${d.name} ${d.description ?? ""}`
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  const groups = new Map<string, typeof shown>();
  for (const d of shown) {
    const key = d.active ? (d.focus ?? "Other") : "Archived";
    groups.set(key, [...(groups.get(key) ?? []), d]);
  }

  const href = (value: string) => {
    const query = new URLSearchParams();
    if (value) query.set("focus", value);
    if (q) query.set("q", q);
    const text = query.toString();
    return text ? `/goalie/drills?${text}` : "/goalie/drills";
  };

  return (
    <Page>
      <GoalieHeader active="drills">
        <FormDialog title="Add a drill" label="Add a drill" wide>
          <DrillForm />
        </FormDialog>
      </GoalieHeader>

      <form action="/goalie/drills" className="flex gap-2">
        {focus && <input type="hidden" name="focus" value={focus} />}
        <Input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Search drills"
          aria-label="Search drills"
          className="max-w-sm"
        />
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>

      <nav className="flex flex-wrap gap-2" aria-label="Works on">
        {["", ...focuses].map((f) => (
          <Button
            key={f || "all"}
            asChild
            size="sm"
            variant={focus === f ? "default" : "outline"}
          >
            <Link href={href(f)}>{f || "All"}</Link>
          </Button>
        ))}
      </nav>

      {shown.length === 0 && (
        <p className="text-muted-foreground">No drills found.</p>
      )}

      {[...groups].map(([group, drills]) => (
        <section key={group} className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
            {group}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {drills.map((d) => (
              <li key={d.id}>
                <FormDialog
                  card
                  wide
                  title={d.name}
                  label={
                    <>
                      {parseDiagram(d.diagram) && (
                        <RinkDiagram
                          diagram={parseDiagram(d.diagram)!}
                          className="mb-2 rounded-lg border"
                        />
                      )}
                      <span className="flex items-start justify-between gap-2">
                        <span className="font-semibold">{d.name}</span>
                        <span className="shrink-0 text-sm text-muted-foreground">
                          {d.minutes} min
                        </span>
                      </span>
                      {d.description && (
                        <span className="line-clamp-2 text-sm text-muted-foreground">
                          {d.description}
                        </span>
                      )}
                      <span className="mt-auto flex items-center gap-2 pt-2">
                        {!d.active && (
                          <Badge variant="secondary">Archived</Badge>
                        )}
                        {(d.video_url || d.video_path) && (
                          <Video
                            className="size-4 text-muted-foreground"
                            aria-label="Has a video"
                          />
                        )}
                      </span>
                    </>
                  }
                >
                  <DrillForm
                    drill={{
                      ...d,
                      diagram: parseDiagram(d.diagram),
                      video_src: d.video_path
                        ? (videoSrc.get(d.video_path) ?? null)
                        : null,
                    }}
                  />
                </FormDialog>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Page>
  );
}
