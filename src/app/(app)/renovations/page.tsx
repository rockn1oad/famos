import type { Metadata } from "next";
import Link from "next/link";

import { ProjectForm } from "@/app/(app)/renovations/forms";
import { requireParent } from "@/lib/auth/dal";
import { summarize } from "@/lib/home/renovations";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Renovations" };

// TODO (UX): plain working starter.
export default async function RenovationsPage() {
  await requireParent();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("renovation_projects")
    .select(
      "id, name, icon, area, priority, phase, active, renovation_steps(done, cost_low, cost_high), renovation_issues(resolved)",
    )
    .order("phase", { nullsFirst: false })
    .order("name");
  if (error) throw new Error(error.message);

  const areas = [
    ...new Set(data.flatMap((p) => (p.area ? [p.area] : []))),
  ].sort();
  const list = (projects: typeof data) => (
    <ul className="divide-y">
      {projects.map((p) => {
        const s = summarize(p.renovation_steps);
        const open = p.renovation_issues.filter((i) => !i.resolved).length;
        return (
          <li key={p.id}>
            <Link href={`/renovations/${p.id}`} className="block py-3">
              <p>
                {p.icon} {p.name}
              </p>
              <p className="text-sm text-muted-foreground">
                {[
                  `${s.done}/${s.total} steps`,
                  p.priority !== "medium" && `${p.priority} priority`,
                  p.phase && `phase ${p.phase}`,
                  open > 0 && `${open} open`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </Link>
          </li>
        );
      })}
    </ul>
  );
  const active = data.filter((p) => p.active);
  const archived = data.filter((p) => !p.active);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/" className="text-sm text-muted-foreground">
        ← Home
      </Link>
      <h1 className="text-2xl font-semibold">Renovations</h1>

      <details>
        <summary className="font-medium">Add a project</summary>
        <ProjectForm areas={areas} />
      </details>

      {[...areas, null].map((a) => {
        const projects = active.filter((p) => p.area === a);
        return (
          projects.length > 0 && (
            <section key={a ?? ""}>
              <h2 className="font-medium">{a ?? "No area"}</h2>
              {list(projects)}
            </section>
          )
        );
      })}

      {archived.length > 0 && (
        <details>
          <summary className="text-sm">Archived ({archived.length})</summary>
          {list(archived)}
        </details>
      )}
    </main>
  );
}
