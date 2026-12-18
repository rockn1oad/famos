import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import {
  changeIssue,
  changeStep,
  deleteExpense,
} from "@/app/(app)/renovations/actions";
import {
  ActionButton,
  ExpenseForm,
  IssueForm,
  ProjectForm,
  StepForm,
} from "@/app/(app)/renovations/forms";
import { requireParent } from "@/lib/auth/dal";
import { formatDay } from "@/lib/dates";
import {
  costLabel,
  KIND_LABELS,
  KINDS,
  money,
  PHASES,
  STAGES,
  summarize,
} from "@/lib/home/renovations";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Renovation" };

// TODO (UX): plain working starter.
export default async function ProjectPage({
  params,
}: PageProps<"/renovations/[id]">) {
  await requireParent();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const supabase = await createClient();
  const [projects, steps, issues, expenses, deps] = await Promise.all([
    // All of them: for the area list and the names this one waits on.
    supabase
      .from("renovation_projects")
      .select("*, renovation_steps(done, cost_low, cost_high)"),
    supabase
      .from("renovation_steps")
      .select("*")
      .eq("project_id", id)
      .order("sort_order")
      .order("created_at"),
    supabase
      .from("renovation_issues")
      .select("*")
      .eq("project_id", id)
      .order("resolved")
      .order("created_at", { ascending: false }),
    supabase
      .from("renovation_expenses")
      .select("*")
      .eq("project_id", id)
      .order("spent_on", { ascending: false }),
    supabase
      .from("renovation_dependencies")
      .select("depends_on_id")
      .eq("project_id", id),
  ]);
  const failed =
    projects.error ??
    steps.error ??
    issues.error ??
    expenses.error ??
    deps.error;
  if (failed || !projects.data) throw new Error(failed?.message);
  const project = projects.data.find((p) => p.id === id);
  if (!project) notFound();

  const s = summarize(steps.data!);
  const spent = expenses.data!.reduce((sum, e) => sum + e.amount, 0);
  const next = steps.data!.find((t) => !t.done);
  const areas = [
    ...new Set(projects.data.flatMap((p) => (p.area ? [p.area] : []))),
  ].sort();
  const waitsOn = projects.data.filter((p) =>
    deps.data!.some((d) => d.depends_on_id === p.id),
  );

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/renovations" className="text-sm text-muted-foreground">
        ← Renovations
      </Link>

      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">
          {project.icon} {project.name}
        </h1>
        <p className="text-sm text-muted-foreground">
          {[
            !project.active && "archived",
            project.area,
            project.location,
            `${project.priority} priority`,
            project.phase && PHASES[project.phase],
            ...project.tags,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {project.description && (
          <p className="whitespace-pre-wrap">{project.description}</p>
        )}
        <p className="text-sm">
          {s.done} of {s.total} steps ({s.pct}%) · estimate {money(s.low)}–
          {money(s.high)}
          {s.quotes > 0 && ` · ${s.quotes} need a quote`}
        </p>
      </header>

      {waitsOn.length > 0 && (
        <section>
          <h2 className="font-medium">First</h2>
          <ul>
            {waitsOn.map((p) => {
              const d = summarize(p.renovation_steps);
              return (
                <li key={p.id} className="text-sm">
                  <Link href={`/renovations/${p.id}`} className="underline">
                    {p.icon} {p.name}
                  </Link>{" "}
                  — {d.done}/{d.total} done
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {next && (
        <section className="flex flex-col gap-2 rounded-xl border p-4">
          <h2 className="text-sm text-muted-foreground">Up next</h2>
          <p>{next.name}</p>
          <div className="flex gap-2">
            <ActionButton
              action={changeStep}
              values={{ id: next.id, project_id: id, do: "done" }}
            >
              Done
            </ActionButton>
            <ActionButton
              action={changeStep}
              values={{ id: next.id, project_id: id, do: "skip" }}
            >
              Skip for now
            </ActionButton>
          </div>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="font-medium">The plan</h2>
        {STAGES.map((stage) => {
          const inStage = steps.data!.filter((t) => t.stage === stage);
          return (
            inStage.length > 0 && (
              <div key={stage}>
                <h3 className="text-sm text-muted-foreground">{stage}</h3>
                <ul className="divide-y">
                  {inStage.map((t) => (
                    <li key={t.id} className="flex flex-col gap-1 py-2">
                      <div className="flex items-start gap-2">
                        <ActionButton
                          action={changeStep}
                          values={{
                            id: t.id,
                            project_id: id,
                            do: t.done ? "undone" : "done",
                          }}
                          label={`${t.done ? "Not done" : "Done"}: ${t.name}`}
                        >
                          {t.done ? "✓" : "○"}
                        </ActionButton>
                        <p className={t.done ? "line-through" : ""}>{t.name}</p>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {[
                          costLabel(t.cost_low, t.cost_high),
                          t.diy_hire,
                          t.system,
                          t.priority !== "medium" && `${t.priority} priority`,
                          t.suggested && "suggested",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      <details>
                        <summary className="text-sm">
                          {t.notes ? "Notes and edit" : "Edit"}
                        </summary>
                        {t.notes && (
                          <p className="pt-2 text-sm whitespace-pre-wrap">
                            {t.notes}
                          </p>
                        )}
                        <StepForm projectId={id} step={t} />
                        <details className="pt-2">
                          <summary className="text-sm">Delete</summary>
                          <ActionButton
                            action={changeStep}
                            values={{ id: t.id, project_id: id, do: "delete" }}
                          >
                            Delete this step
                          </ActionButton>
                        </details>
                      </details>
                    </li>
                  ))}
                </ul>
              </div>
            )
          );
        })}
        <details>
          <summary className="text-sm font-medium">Add a step</summary>
          <StepForm projectId={id} />
        </details>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-medium">Issues and blockers</h2>
        <IssueForm projectId={id} />
        <ul className="divide-y">
          {issues.data!.map((i) => (
            <li key={i.id} className="flex flex-col gap-1 py-2">
              <p className={i.resolved ? "line-through" : ""}>
                <span className="text-sm text-muted-foreground">
                  {KIND_LABELS[i.kind as (typeof KINDS)[number]]}:{" "}
                </span>
                {i.body}
              </p>
              <div className="flex gap-2">
                <ActionButton
                  action={changeIssue}
                  values={{ id: i.id, do: i.resolved ? "reopen" : "resolve" }}
                >
                  {i.resolved ? "Reopen" : "Resolve"}
                </ActionButton>
                <ActionButton
                  action={changeIssue}
                  values={{ id: i.id, do: "delete" }}
                >
                  Delete
                </ActionButton>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-medium">Money</h2>
        <p className="text-sm">
          Spent {money(spent)}
          {project.budget != null &&
            ` of ${money(project.budget)}${spent > project.budget ? " (over budget)" : ""}`}
        </p>
        <ExpenseForm projectId={id} />
        <ul className="divide-y">
          {expenses.data!.map((e) => (
            <li key={e.id} className="flex items-center gap-2 py-2 text-sm">
              <p className="flex-1">
                ${e.amount.toFixed(2)} · {formatDay(e.spent_on)}
                {e.note && ` · ${e.note}`}
              </p>
              <ActionButton
                action={deleteExpense}
                values={{ id: e.id }}
                label={`Delete $${e.amount.toFixed(2)}`}
              >
                Delete
              </ActionButton>
            </li>
          ))}
        </ul>
      </section>

      <details>
        <summary className="font-medium">Edit project</summary>
        <ProjectForm project={project} areas={areas} />
      </details>
    </main>
  );
}
