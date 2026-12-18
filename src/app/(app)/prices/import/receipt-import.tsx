"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDay } from "@/lib/dates";
import { money } from "@/lib/prices/price";

import {
  importReceipt,
  readReceipt,
  type ImportState,
  type Preview,
  type ReadState,
} from "./actions";

// TODO (UX): plain working starter. Step 1: pick the PDF. Step 2: review.
export function ReceiptImport() {
  const [state, read, reading] = useActionState(readReceipt, {} as ReadState);

  return (
    <div className="flex flex-col gap-5">
      <form action={read} className="flex flex-col gap-3">
        <Input
          type="file"
          name="file"
          accept="application/pdf"
          aria-label="Receipt PDF"
          required
        />
        <p aria-live="polite" className="min-h-5 text-sm text-destructive">
          {state.message}
        </p>
        <Button type="submit" disabled={reading}>
          {reading ? "Reading…" : "Read the receipt"}
        </Button>
      </form>
      {/* A new key per read resets the review. */}
      {state.preview && (
        <Review key={JSON.stringify(state.preview)} preview={state.preview} />
      )}
    </div>
  );
}

function Review({ preview }: { preview: Preview }) {
  const [rows, setRows] = useState(() =>
    preview.items.map((item) => ({ ...item, include: !item.duplicate })),
  );
  const [result, setResult] = useState<ImportState>({});
  const [saving, startSaving] = useTransition();

  const change = (index: number, patch: Partial<(typeof rows)[number]>) =>
    setRows((all) => all.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  const chosen = rows.filter((r) => r.include);
  const sum = preview.items.reduce((s, i) => s + i.price, 0);
  const off =
    preview.subtotal !== null && Math.abs(sum - preview.subtotal) >= 0.02;

  if (result.added !== undefined) {
    return (
      <p role="status">
        Added {result.added} price{result.added === 1 ? "" : "s"}.{" "}
        <Link href="/prices" className="underline">
          See the price book
        </Link>
      </p>
    );
  }

  return (
    <section className="flex flex-col gap-3 border-t pt-4">
      <h2 className="font-semibold">
        {formatDay(preview.date)} · {preview.items.length} items
        {preview.total !== null && ` · ${money(preview.total)}`}
      </h2>
      {preview.imported && (
        <p role="alert" className="text-sm text-destructive">
          This receipt looks like it was already imported.
        </p>
      )}
      {off && (
        <p role="alert" className="text-sm text-destructive">
          The items add up to {money(sum)}, but the receipt&apos;s subtotal is{" "}
          {money(preview.subtotal!)}. Check the lines before saving.
        </p>
      )}
      <ul className="flex flex-col divide-y">
        {rows.map((row, i) => (
          <li key={i} className="flex items-start gap-2 py-2">
            <input
              type="checkbox"
              className="mt-2 size-5"
              aria-label={`Include ${row.receiptName}`}
              checked={row.include}
              onChange={(e) => change(i, { include: e.target.checked })}
            />
            <span className="flex flex-1 flex-col gap-1">
              <Input
                aria-label={`Name for ${row.receiptName}`}
                value={row.name}
                maxLength={160}
                onChange={(e) => change(i, { name: e.target.value })}
              />
              <span className="text-xs text-muted-foreground">
                {row.receiptName}
                {row.size && ` · ${row.size}`}
                {row.duplicate && " · looks already logged"}
              </span>
            </span>
            <span className="mt-2">{money(row.price)}</span>
          </li>
        ))}
      </ul>
      {preview.tax !== null && preview.tax > 0 && (
        <p className="text-sm text-muted-foreground">
          Plus {money(preview.tax)} tax, saved as its own line.
        </p>
      )}
      <p aria-live="polite" className="min-h-5 text-sm text-destructive">
        {result.message}
      </p>
      <Button
        disabled={saving}
        onClick={() =>
          startSaving(async () =>
            setResult(
              await importReceipt({
                date: preview.date,
                total: preview.total,
                tax: preview.tax,
                items: chosen.map(({ name, receiptName, price, size }) => ({
                  name,
                  receiptName,
                  price,
                  size,
                })),
              }),
            ),
          )
        }
      >
        {saving ? "Saving…" : `Add ${chosen.length} items`}
      </Button>
    </section>
  );
}
