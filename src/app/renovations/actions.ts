"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireParent } from "@/lib/auth/dal";
import {
  DIY,
  KINDS,
  lastPlace,
  PRIORITIES,
  STAGES,
} from "@/lib/home/renovations";
import { createClient } from "@/lib/supabase/server";

export type FormState = { message?: string; ok?: boolean };

const FAILED = "Couldn't save that. Try again.";

function done(error: { code?: string; message: string } | null): FormState {
  if (error) {
    console.error("renovation change failed", error.code, error.message);
    return { message: FAILED };
  }
  revalidatePath("/renovations", "layout");
  return { ok: true, message: "Saved." };
}

const blank = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === "" || v == null ? null : v), schema.nullable());

const text = (max: number) => blank(z.string().trim().max(max));
const cost = blank(z.coerce.number("Enter a number.").min(0).max(100_000_000));
const invalid = (e: z.ZodError): FormState => ({
  message: e.issues[0]?.message,
});

export async function saveProject(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const parsed = z
    .object({
      name: z.string().trim().min(1, "Enter a name.").max(200),
      icon: z.string().trim().max(16),
      area: text(60),
      location: text(120),
      priority: z.enum(PRIORITIES),
      phase: blank(z.coerce.number().int().min(1).max(6)),
      tags: z.string().max(500),
      description: text(10_000),
      budget: blank(
        z.coerce
          .number("Enter a number.")
          .positive("Leave the budget empty if there isn't one.")
          .max(100_000_000),
      ),
      active: z.boolean(),
    })
    .safeParse({
      ...Object.fromEntries(formData),
      icon: formData.get("icon") ?? "",
      active: formData.get("active") === "on",
    });
  if (!parsed.success) return invalid(parsed.error);

  const row = {
    ...parsed.data,
    icon: parsed.data.icon || "🛠",
    tags: [
      ...new Set(
        parsed.data.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      ),
    ],
  };
  const supabase = await createClient();
  const id = z.uuid().safeParse(formData.get("id"));
  if (id.success) {
    const { error } = await supabase
      .from("renovation_projects")
      .update(row)
      .eq("id", id.data);
    return done(error);
  }
  const created = await supabase
    .from("renovation_projects")
    .insert(row)
    .select("id")
    .single();
  if (created.error) return done(created.error);
  revalidatePath("/renovations", "layout");
  redirect(`/renovations/${created.data.id}`);
}

/** The place after a project's last step. */
async function endOf(
  supabase: Awaited<ReturnType<typeof createClient>>,
  projectId: string,
) {
  const { data, error } = await supabase
    .from("renovation_steps")
    .select("sort_order")
    .eq("project_id", projectId);
  if (error) throw new Error(error.message);
  return lastPlace(data.map((s) => s.sort_order));
}

export async function saveStep(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const parsed = z
    .object({
      project_id: z.uuid(),
      name: z.string().trim().min(1, "Enter the step.").max(200),
      stage: z.enum(STAGES),
      priority: z.enum(PRIORITIES),
      system: text(60),
      diy_hire: blank(z.enum(DIY)),
      phase: blank(z.coerce.number().int().min(1).max(6)),
      cost_low: cost,
      cost_high: cost,
      cost_note: text(200),
      notes: text(10_000),
    })
    .refine(
      (s) =>
        s.cost_low == null || s.cost_high == null || s.cost_low <= s.cost_high,
      "The low cost is above the high one.",
    )
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createClient();
  const id = z.uuid().safeParse(formData.get("id"));
  const { error } = await (id.success
    ? supabase.from("renovation_steps").update(parsed.data).eq("id", id.data)
    : supabase.from("renovation_steps").insert({
        ...parsed.data,
        sort_order: await endOf(supabase, parsed.data.project_id),
      }));
  return done(error);
}

/** Tick, untick, skip (to the end of the line) or delete a step. */
export async function changeStep(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const parsed = z
    .object({
      id: z.uuid(),
      project_id: z.uuid(),
      do: z.enum(["done", "undone", "skip", "delete"]),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { message: FAILED };
  const { id, project_id, do: what } = parsed.data;

  const supabase = await createClient();
  const steps = supabase.from("renovation_steps");
  const { error } = await (what === "delete"
    ? steps.delete().eq("id", id)
    : steps
        .update(
          what === "skip"
            ? { sort_order: await endOf(supabase, project_id) }
            : { done: what === "done" },
        )
        .eq("id", id));
  return done(error);
}

export async function addIssue(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const parsed = z
    .object({
      project_id: z.uuid(),
      kind: z.enum(KINDS),
      body: z.string().trim().min(1, "Write what you ran into.").max(2000),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase
    .from("renovation_issues")
    .insert(parsed.data);
  return done(error);
}

export async function changeIssue(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const parsed = z
    .object({ id: z.uuid(), do: z.enum(["resolve", "reopen", "delete"]) })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { message: FAILED };
  const { id, do: what } = parsed.data;
  const supabase = await createClient();
  const issues = supabase.from("renovation_issues");
  const { error } = await (what === "delete"
    ? issues.delete().eq("id", id)
    : issues.update({ resolved: what === "resolve" }).eq("id", id));
  return done(error);
}

export async function addExpense(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const parsed = z
    .object({
      project_id: z.uuid(),
      amount: z.coerce
        .number("Enter an amount.")
        .positive("Enter an amount.")
        .max(100_000_000),
      note: text(500),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase
    .from("renovation_expenses")
    .insert(parsed.data);
  return done(error);
}

export async function deleteExpense(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireParent();
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return { message: FAILED };
  const supabase = await createClient();
  const { error } = await supabase
    .from("renovation_expenses")
    .delete()
    .eq("id", id.data);
  return done(error);
}
