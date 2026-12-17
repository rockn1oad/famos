"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireParent } from "@/lib/auth/dal";
import { addDays, isDate } from "@/lib/dates";
import { allRows, cardState } from "@/lib/money/bank";
import { LOG_CATEGORIES, LOG_CATEGORY_KEYS } from "@/lib/money/categories";
import {
  SOURCES,
  cardMoves,
  cardSummary,
  parseStatement,
  pocketSummary,
  previewRows,
  wealthsimpleMoves,
} from "@/lib/money/statement";
import { createClient } from "@/lib/supabase/server";

const MAX_BYTES = 4 * 1024 * 1024;

export type Preview = Awaited<ReturnType<typeof build>>;
export type PreviewState = {
  message?: string;
  preview?: Preview;
  /** Changes with every new preview, so the list starts fresh. */
  id?: string;
};
export type CommitState = {
  message?: string;
  done?: {
    imported: number;
    staged: number;
    pockets_moved: number;
    card_moved: number;
  };
};

async function build(
  source: (typeof SOURCES)[number],
  text: string,
  cardText: string | null,
) {
  const statement = parseStatement(text);
  if ("error" in statement) throw new Error(statement.error);
  const ws = source === "wealthsimple" ? wealthsimpleMoves(text) : [];
  if (!statement.rows.length && !ws.length) {
    throw new Error("No transactions found in this file.");
  }
  const card = cardText ? parseStatement(cardText) : null;

  const supabase = await createClient();
  const dates = [
    ...statement.rows.map((r) => r.date),
    ...(card && "rows" in card ? card.rows.map((r) => r.date) : []),
  ].sort();
  const since = dates[0] ?? "9999-12-31";

  const [logged, queued, receipts] = await Promise.all([
    allRows((from, to) =>
      supabase
        .from("finance_log")
        .select("date:log_date, amount")
        .gte("log_date", since)
        .order("id")
        .range(from, to),
    ),
    // Lines marked "not spending" count too, so they stay unticked.
    allRows((from, to) =>
      supabase
        .from("finance_pending")
        .select("date:log_date, amount")
        .gte("log_date", since)
        .in("status", ["pending", "dismissed"])
        .order("id")
        .range(from, to),
    ),
    allRows((from, to) =>
      supabase
        .from("costco_receipts")
        .select("receipt_date, kind, total")
        .gte(
          "receipt_date",
          since === "9999-12-31" ? since : addDays(since, -10),
        )
        .order("id")
        .range(from, to),
    ),
  ]);
  const { rows, matched, cardOnly } = previewRows(
    statement,
    [...logged, ...queued],
    receipts,
    card && "rows" in card ? card.rows : undefined,
  );

  let pockets = null;
  if (ws.length) {
    const [funds, state, applied] = await Promise.all([
      supabase
        .from("finance_funds")
        .select("id, name, saved, ws_account_id, ws_account_number")
        .order("sort_order"),
      supabase
        .from("finance_sync_state")
        .select("value")
        .eq("key", "ws_balances_as_of")
        .maybeSingle(),
      allRows((from, to) =>
        supabase
          .from("finance_ws_moves")
          .select("move_key")
          .gte("move_date", ws.map((m) => m.date).sort()[0])
          .order("move_key")
          .range(from, to),
      ),
    ]);
    const error = funds.error ?? state.error;
    if (error) throw new Error(error.message);
    const asOf = state.data?.value ?? "0000-00-00";
    pockets = {
      as_of: asOf,
      ...pocketSummary(
        ws,
        funds.data!,
        new Set(applied.map((a) => a.move_key)),
        asOf,
      ),
    };
  }

  let owed = null;
  if (source === "capital_one") {
    const state = await cardState(supabase);
    if (state) {
      owed = cardSummary(
        cardMoves(statement.rows),
        state.balance,
        state.counted,
      );
    }
  }

  return {
    source,
    rows,
    pockets,
    card: owed,
    paired: card
      ? "error" in card
        ? { error: card.error }
        : { matched, cardOnly }
      : null,
  };
}

export async function previewStatement(
  _prev: PreviewState,
  formData: FormData,
): Promise<PreviewState> {
  await requireParent();
  const source = z.enum(SOURCES).safeParse(formData.get("source"));
  if (!source.success) return { message: "Pick where the file is from." };
  const file = formData.get("file");
  const cardFile = formData.get("card_file");
  if (!(file instanceof File) || !file.size) {
    return { message: "Choose a CSV file." };
  }
  const extra =
    source.data === "wealthsimple" && cardFile instanceof File && cardFile.size
      ? cardFile
      : null;
  if (file.size + (extra?.size ?? 0) > MAX_BYTES) {
    return { message: "That file is too big. Export a shorter date range." };
  }
  try {
    const preview = await build(
      source.data,
      await file.text(),
      extra ? await extra.text() : null,
    );
    return { preview, id: crypto.randomUUID() };
  } catch (error) {
    console.error("previewStatement failed", error);
    return {
      message: error instanceof Error ? error.message : "Couldn't read that.",
    };
  }
}

const date = z.string().refine(isDate);
const amount = z.number().finite().min(-1_000_000).max(1_000_000);
const category = z.enum(LOG_CATEGORY_KEYS);
const text = z.string().trim().min(1).max(300);
const move = { key: z.string().max(1000), date, amount };

const commitSchema = z.object({
  source: z.enum(SOURCES),
  entries: z.array(
    z.object({
      date,
      name: z
        .string()
        .trim()
        .min(1)
        .transform((s) => s.slice(0, 300)),
      amount: amount.positive(),
      category: category.nullable(),
    }),
  ),
  review: z.array(
    z.object({
      date,
      description: text,
      amount: amount.positive(),
      category: category.nullable(),
    }),
  ),
  pocket_moves: z.array(
    z.object({
      ...move,
      fund_id: z.uuid(),
      account_id: z.string(),
      description: z.string(),
    }),
  ),
  card_moves: z.array(z.object({ ...move, description: z.string() })),
});

export async function commitStatement(
  _prev: CommitState,
  formData: FormData,
): Promise<CommitState> {
  await requireParent();
  let raw: unknown;
  try {
    raw = JSON.parse(String(formData.get("payload")));
  } catch {
    return { message: "Couldn't read that. Preview the file again." };
  }
  const parsed = commitSchema.safeParse(raw);
  if (!parsed.success) {
    return { message: "A ticked line has a missing or bad amount." };
  }
  const { entries, ...rest } = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("import_statement", {
    ...rest,
    entries: entries.map((e) => {
      const key = e.category ?? "living";
      return { ...e, category: key, icon: LOG_CATEGORIES[key].icon };
    }),
  });
  if (error) {
    console.error("commitStatement failed", error.code, error.message);
    return { message: "Couldn't import that. Nothing was saved." };
  }
  revalidatePath("/budget", "layout");
  return { done: data as NonNullable<CommitState["done"]> };
}
