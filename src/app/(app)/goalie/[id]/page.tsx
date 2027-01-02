import { ArrowLeft, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import { Builder } from "@/app/(app)/goalie/[id]/builder";
import { drillValues } from "@/app/(app)/goalie/drill-data";
import { FormDialog } from "@/app/(app)/goalie/form-dialog";
import { SessionForm } from "@/app/(app)/goalie/forms";
import { Page } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireParent } from "@/lib/auth/dal";
import { buildBlocks, type DrillRow } from "@/lib/coach/plan";
import { teamBySlug } from "@/lib/coach/teams";
import { formatDayLong, formatTime, today } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Build a practice" };

const DRILL =
  "drill:goalie_drills!goalie_session_drills_drill_id_family_id_fkey(name, focus, description, video_url, diagram)";
const GOALIE =
  "goalie_drill:goalie_drills!goalie_session_drills_goalie_drill_fkey(name, focus, description, video_url, diagram)";

// TODO (UX): a first design.
export default async function PracticePage({
  params,
}: PageProps<"/goalie/[id]">) {
  await requireParent();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createClient();
  const [session, kids, rows, drills] = await Promise.all([
    supabase.from("goalie_sessions").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("profiles")
      .select("id, name:display_name")
      .eq("role", "kid")
      .order("display_name"),
    supabase
      .from("goalie_session_drills")
      .select(`id, minutes, drill_id, goalie_drill_id, ${DRILL}, ${GOALIE}`)
      .eq("session_id", id)
      .order("sort_order")
      .order("id"),
    supabase.from("goalie_drills").select("*").order("focus").order("name"),
  ]);
  const error = session.error ?? kids.error ?? rows.error ?? drills.error;
  if (error) throw new Error(error.message);
  if (!session.data) notFound();
  const s = session.data;

  const values = await drillValues(supabase, drills.data!);
  const blocks = buildBlocks(rows.data as DrillRow[]);
  const team = teamBySlug(s.team);
  const kid =
    team?.label ?? kids.data!.find((k) => k.id === s.profile_id)?.name;

  return (
    <Page>
      <Link
        href="/goalie"
        className="flex items-center gap-1 text-sm text-muted-foreground"
      >
        <ArrowLeft className="size-4" /> Practices
      </Link>

      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {formatDayLong(s.session_date)}
            {s.start_time && ` · ${formatTime(s.start_time)}`}
            {kid && ` · ${kid}`}
          </p>
          <h1 className="text-3xl font-bold tracking-tight">
            {s.title ?? "Practice"}
            {s.done && (
              <Badge variant="secondary" className="ml-3 align-middle">
                Done
              </Badge>
            )}
          </h1>
          {s.notes && (
            <p className="mt-1 max-w-2xl text-muted-foreground">{s.notes}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {team && (
            <Button asChild size="sm" variant="outline">
              <a href={team.path} target="_blank" rel="noreferrer">
                Coach page <ExternalLink />
              </a>
            </Button>
          )}
          <FormDialog
            title="Practice details"
            label="Edit details"
            variant="outline"
          >
            <SessionForm session={s} people={kids.data!} today={today()} />
          </FormDialog>
        </div>
      </header>

      <Builder
        sessionId={s.id}
        blocks={blocks.map((b, i) => ({
          block: b,
          drillId: rows.data![i].drill_id,
          goalieDrillId: rows.data![i].goalie_drill_id,
        }))}
        drills={[...values.values()]}
      />
    </Page>
  );
}
