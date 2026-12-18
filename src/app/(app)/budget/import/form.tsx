"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";

import {
  type CommitState,
  type Preview,
  type PreviewState,
  commitStatement,
  previewStatement,
} from "@/app/(app)/budget/import/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDay } from "@/lib/dates";
import { LOG_CATEGORIES, LOG_CATEGORY_KEYS } from "@/lib/money/categories";
import type { Source } from "@/lib/money/statement";
import { money } from "@/lib/prices/price";

// TODO (UX): plain working starters.

const SOURCE_HELP: Record<
  Source,
  { label: string; url?: string; steps: string }
> = {
  capital_one: {
    label: "Capital One",
    url: "https://www.capitalone.ca/",
    steps: "Sign in → View Account → download transactions → CSV, last month.",
  },
  wealthsimple: {
    label: "Wealthsimple",
    url: "https://my.wealthsimple.com/app/activity",
    steps:
      "On the web: Activity → Download activities → last month, chequing → CSV.",
  },
  generic: { label: "Other bank", steps: "Export a CSV from your bank." },
};

const select = "h-9 rounded-md border bg-background px-2 text-sm";

export function ImportForm() {
  const [source, setSource] = useState<Source>("capital_one");
  const [state, action, pending] = useActionState(
    previewStatement,
    {} as PreviewState,
  );
  const help = SOURCE_HELP[source];

  return (
    <>
      <form action={action} className="flex flex-col gap-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="source">From</Label>
          <select
            id="source"
            name="source"
            key={source}
            defaultValue={source}
            onChange={(e) => setSource(e.target.value as Source)}
            className={select}
          >
            {Object.entries(SOURCE_HELP).map(([key, s]) => (
              <option key={key} value={key}>
                {s.label}
              </option>
            ))}
          </select>
          <p className="text-sm text-muted-foreground">
            {help.steps}{" "}
            {help.url && (
              <a
                href={help.url}
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                Open {help.label}
              </a>
            )}
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="file">CSV file</Label>
          <Input
            id="file"
            name="file"
            type="file"
            accept=".csv,text/csv"
            required
          />
        </div>
        {source === "wealthsimple" && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="card_file">Card file (usually leave empty)</Label>
            <Input
              id="card_file"
              name="card_file"
              type="file"
              accept=".csv,text/csv"
            />
            <p className="text-sm text-muted-foreground">
              Only for older files that say “Online bill payment”: names each
              payment by the card purchase it paid.
            </p>
          </div>
        )}
        {state.message && (
          <p role="alert" className="text-sm text-destructive">
            {state.message}
          </p>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? "Reading…" : "Preview"}
        </Button>
      </form>
      {state.preview && <PreviewList key={state.id} preview={state.preview} />}
    </>
  );
}

function PreviewList({ preview }: { preview: Preview }) {
  const [rows, setRows] = useState(() =>
    preview.rows.map((r) => ({ ...r, amount: String(r.amount) })),
  );
  const [skipped, setSkipped] = useState<string[]>([]);
  const [state, action, pending] = useActionState(
    commitStatement,
    {} as CommitState,
  );

  if (state.done) {
    const { imported, staged, pockets_moved, card_moved } = state.done;
    return (
      <p role="status" className="rounded-md border p-3">
        Added {imported} to the log, {staged} to review. {pockets_moved} pocket
        movements and {card_moved} card lines counted.{" "}
        {staged > 0 && (
          <Link href="/budget/review" className="underline">
            Review them
          </Link>
        )}
      </p>
    );
  }

  const change = (i: number, patch: Partial<(typeof rows)[number]>) =>
    setRows((all) => all.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const pocketMoves =
    preview.pockets?.moves.filter((m) => !skipped.includes(m.fund_id)) ?? [];
  const cardLines = preview.card?.moves ?? [];
  const ticked = rows.filter((r) => r.include);
  const unsorted = ticked.filter(
    (r) => !r.category && !r.possible_duplicate && !r.likely_payment,
  );

  const payload = (later: boolean) => {
    const review = later ? unsorted : [];
    return JSON.stringify({
      source: preview.source,
      entries: ticked
        .filter((r) => !review.includes(r))
        .map((r) => ({
          date: r.date,
          name: r.description,
          amount: Number(r.amount),
          category: r.category,
        })),
      review: review.map((r) => ({
        date: r.date,
        description: r.description,
        amount: Number(r.amount),
        category: null,
      })),
      pocket_moves: pocketMoves,
      card_moves: cardLines,
    });
  };
  const send = (later: boolean) => {
    const data = new FormData();
    data.set("payload", payload(later));
    action(data);
  };
  const nothing = !ticked.length && !pocketMoves.length && !cardLines.length;

  return (
    <section className="flex flex-col gap-4">
      {preview.card && (
        <p className="rounded-md border p-3 text-sm">
          Owed on the card (lines after {formatDay(preview.card.as_of)}):{" "}
          {money(preview.card.owed)} + {money(preview.card.purchases)} −{" "}
          {money(preview.card.payments)} ={" "}
          <strong>{money(preview.card.after)}</strong>. Compare with Capital
          One.
        </p>
      )}

      {preview.pockets && (
        <div className="rounded-md border p-3 text-sm">
          <h2 className="font-medium">
            Balances (activity after {formatDay(preview.pockets.as_of)})
          </h2>
          {preview.pockets.funds.length === 0 && <p>Nothing new.</p>}
          {preview.pockets.funds.map((f) => (
            <label key={f.id} className="flex items-center gap-2 py-1">
              <input
                type="checkbox"
                checked={!skipped.includes(f.id)}
                onChange={(e) =>
                  setSkipped((s) =>
                    e.target.checked
                      ? s.filter((id) => id !== f.id)
                      : [...s, f.id],
                  )
                }
              />
              <span className="flex-1">{f.name}</span>
              <span className="tabular-nums">
                {money(f.saved)} → {money(f.after)}
              </span>
            </label>
          ))}
          {preview.pockets.unmapped.length > 0 && (
            <p className="text-muted-foreground">
              Not tracked:{" "}
              {preview.pockets.unmapped
                .map((u) => `${u.account_id} (${u.rows})`)
                .join(", ")}
            </p>
          )}
        </div>
      )}

      {preview.paired && (
        <p className="text-sm">
          {"error" in preview.paired
            ? `Card file not used: ${preview.paired.error}`
            : `Card file named ${preview.paired.matched} bank lines; ${preview.paired.cardOnly} card purchases are listed unticked.`}
        </p>
      )}

      {rows.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Payments, transfers and likely duplicates start unticked. A ticked
          line with no category goes in as Living.
        </p>
      )}
      <ul className="divide-y">
        {rows.map((r, i) => (
          <li key={i} className="flex flex-col gap-2 py-2">
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={r.include}
                onChange={(e) => change(i, { include: e.target.checked })}
              />
              <span className="flex-1">
                <span className="block">{r.description}</span>
                <span className="text-sm text-muted-foreground">
                  {formatDay(r.date)}
                </span>{" "}
                {r.possible_duplicate && (
                  <Badge variant="outline">Already there?</Badge>
                )}
                {r.likely_payment && (
                  <Badge variant="outline">Payment or transfer</Badge>
                )}
                {r.card_only && <Badge variant="outline">Card only</Badge>}
              </span>
            </label>
            <div className="flex gap-2">
              <select
                aria-label={`Category for ${r.description}`}
                value={r.category ?? ""}
                onChange={(e) =>
                  change(i, {
                    category: (e.target.value ||
                      null) as (typeof r)["category"],
                  })
                }
                className={`${select} flex-1`}
              >
                <option value="">No category</option>
                {LOG_CATEGORY_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {LOG_CATEGORIES[key].label}
                  </option>
                ))}
              </select>
              <Input
                aria-label={`Amount for ${r.description}`}
                inputMode="decimal"
                value={r.amount}
                onChange={(e) => change(i, { amount: e.target.value })}
                className="w-28 text-right"
              />
            </div>
          </li>
        ))}
      </ul>

      {state.message && (
        <p role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={pending || nothing}
          onClick={() => startTransition(() => send(false))}
        >
          {pending
            ? "Importing…"
            : ticked.length
              ? `Import ${ticked.length}`
              : "Update balances"}
        </Button>
        {unsorted.length > 0 && (
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => startTransition(() => send(true))}
          >
            Import {ticked.length - unsorted.length}, review {unsorted.length}{" "}
            later
          </Button>
        )}
      </div>
    </section>
  );
}
