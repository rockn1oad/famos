import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";

import { FormDialog } from "@/app/(app)/goalie/form-dialog";
import { ResourceForm } from "@/app/(app)/goalie/forms";
import { GoalieHeader, Page } from "@/app/(app)/goalie/header";
import { requireParent } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Goalie links" };

function host(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

// TODO (UX): a first design.
export default async function LinksPage() {
  await requireParent();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("goalie_resources")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);

  return (
    <Page>
      <GoalieHeader active="links">
        <FormDialog title="Add a link" label="Add a link">
          <ResourceForm />
        </FormDialog>
      </GoalieHeader>

      {data.length === 0 && (
        <p className="text-muted-foreground">
          No saved links yet. Save videos and articles you want to come back to.
        </p>
      )}

      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {data.map((r) => (
          <li
            key={r.id}
            className="flex flex-col gap-2 rounded-xl border bg-card p-4"
          >
            <a
              href={r.url}
              target="_blank"
              rel="noreferrer"
              className="flex items-start justify-between gap-2 font-semibold hover:underline"
            >
              {r.title}
              <ExternalLink className="mt-1 size-4 shrink-0 text-muted-foreground" />
            </a>
            <p className="text-sm text-muted-foreground">{host(r.url)}</p>
            {r.notes && <p className="text-sm">{r.notes}</p>}
            <div className="mt-auto pt-1">
              <FormDialog title="Edit link" label="Edit" variant="ghost">
                <ResourceForm resource={r} />
              </FormDialog>
            </div>
          </li>
        ))}
      </ul>
    </Page>
  );
}
