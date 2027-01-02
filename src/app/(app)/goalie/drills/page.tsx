import { Video } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { drillValues } from "@/app/(app)/goalie/drill-data";
import { FormDialog } from "@/app/(app)/goalie/form-dialog";
import { DrillForm } from "@/app/(app)/goalie/forms";
import { GoalieHeader, Page } from "@/app/(app)/goalie/header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GoalieHelmet } from "@/components/goalie/goalie-helmet";
import { RinkDiagram } from "@/components/goalie/rink-diagram";
import { requireParent } from "@/lib/auth/dal";
import { parseDiagram } from "@/lib/coach/diagram";
import { createClient } from "@/lib/supabase/server";

const GOALIES = "__goalies__";

export const metadata: Metadata = { title: "Goalie drills" };

// TODO (UX): a first design.
export default async function DrillsPage({
  searchParams,
}: PageProps<"/goalie/drills">) {
  await requireParent();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const focus = typeof params.focus === "string" ? params.focus : "";
  const who =
    params.for === "team" || params.for === "goalie" ? params.for : "";

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("goalie_drills")
    .select("*")
    .order("active", { ascending: false })
    .order("focus")
    .order("name");
  if (error) throw new Error(error.message);

  const values = await drillValues(supabase, data);

  const focuses = [
    ...new Set(data.map((d) => d.focus).filter(Boolean)),
  ] as string[];
  const shown = data.filter(
    (d) =>
      (who ? d.goalie_only : !focus || d.focus === focus) &&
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
    if (value === GOALIES) query.set("for", "goalie");
    else if (value) query.set("focus", value);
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
        {who && <input type="hidden" name="for" value="goalie" />}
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
        {["", GOALIES, ...focuses].map((f) => (
          <Button
            key={f || "all"}
            asChild
            size="sm"
            variant={
              (f === GOALIES ? who : !who && focus === f)
                ? "default"
                : "outline"
            }
          >
            <Link href={href(f)}>
              {f === GOALIES ? "Goalies only" : f || "All"}
            </Link>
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
                        {d.goalie_only && (
                          <Badge variant="secondary" className="gap-1">
                            <GoalieHelmet className="size-3.5" /> Goalies
                          </Badge>
                        )}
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
                  <DrillForm drill={values.get(d.id)} />
                </FormDialog>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Page>
  );
}
