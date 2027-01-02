import type { DrillValues } from "@/app/(app)/goalie/forms";
import { parseDiagram } from "@/lib/coach/diagram";
import type { Tables } from "@/lib/supabase/database.types";
import type { createClient } from "@/lib/supabase/server";

/**
 * Drill rows shaped for the edit form, with a link (good for an hour) to play
 * each uploaded video in the dialog.
 */
export async function drillValues(
  supabase: Awaited<ReturnType<typeof createClient>>,
  rows: Tables<"goalie_drills">[],
): Promise<Map<string, DrillValues>> {
  const paths = rows.flatMap((d) => (d.video_path ? [d.video_path] : []));
  const signed =
    paths.length > 0
      ? await supabase.storage
          .from("drill-videos")
          .createSignedUrls(paths, 3600)
      : { data: [] };
  const src = new Map(
    (signed.data ?? []).flatMap((s) =>
      s.path && s.signedUrl ? [[s.path, s.signedUrl] as const] : [],
    ),
  );
  return new Map(
    rows.map((d) => [
      d.id,
      {
        ...d,
        diagram: parseDiagram(d.diagram),
        video_src: d.video_path ? (src.get(d.video_path) ?? null) : null,
      },
    ]),
  );
}
