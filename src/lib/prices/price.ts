/**
 * Price book logic: unit prices, deals, and finding the price for a list
 * line. Pure, so it works offline and can be unit tested. Ported from the old
 * app (routes/priceBook.js, lib/priceLookup.js).
 */
import { words } from "../grocery/list.ts";

export type PriceEntry = {
  id: string;
  item_name: string;
  store: string;
  price: number;
  size: string | null;
  on_sale: boolean;
  price_only: boolean;
  noted_on: string;
  created_at: string;
};

export type PriceLink = { name: string; price_name: string };

const GRAMS: Record<string, number> = {
  g: 1,
  gram: 1,
  grams: 1,
  kg: 1000,
  kilogram: 1000,
  kilograms: 1000,
  oz: 28.3495,
  ounce: 28.3495,
  ounces: 28.3495,
  lb: 453.592,
  lbs: 453.592,
  pound: 453.592,
  pounds: 453.592,
};
const ML: Record<string, number> = {
  ml: 1,
  l: 1000,
  litre: 1000,
  litres: 1000,
  liter: 1000,
  liters: 1000,
};

/** A price per 100 g, per 100 mL or per piece, from a size like "2 kg". */
export function unitPrice(entry: Pick<PriceEntry, "price" | "size">) {
  const match = entry.size?.match(/(\d+(?:\.\d+)?)\s*-?\s*([a-zA-Z]+)/);
  const qty = match ? Number.parseFloat(match[1]) : 0;
  if (!match || !qty) return { value: entry.price, label: "each" };
  const unit = match[2].toLowerCase();
  if (GRAMS[unit])
    return {
      value: (entry.price / (qty * GRAMS[unit])) * 100,
      label: "per 100 g",
    };
  if (ML[unit])
    return {
      value: (entry.price / (qty * ML[unit])) * 100,
      label: "per 100 mL",
    };
  return { value: entry.price / qty, label: `per ${unit.replace(/s$/, "")}` };
}

/**
 * How one price compares with the others for the same item: a good deal is at
 * least 10% under their average, with two or more to compare against. Only
 * prices in the same unit are compared.
 */
export function dealInfo(entry: PriceEntry, all: PriceEntry[]) {
  const mine = unitPrice(entry);
  const others = all
    .filter((e) => e.id !== entry.id)
    .map(unitPrice)
    .filter((u) => u.label === mine.label);
  const average = others.length
    ? others.reduce((sum, u) => sum + u.value, 0) / others.length
    : null;
  const good = others.length >= 2 && mine.value <= average! * 0.9;
  return {
    ...mine,
    percentBelow: good ? Math.round((1 - mine.value / average!) * 100) : null,
  };
}

export const nameKey = (name: string) => name.trim().toLowerCase();

/** Entries per item name, newest first within each. */
export function byItem(entries: PriceEntry[]) {
  const groups = new Map<string, PriceEntry[]>();
  const newest = [...entries].sort(
    (a, b) =>
      b.noted_on.localeCompare(a.noted_on) ||
      b.created_at.localeCompare(a.created_at),
  );
  for (const entry of newest) {
    const key = nameKey(entry.item_name);
    const group = groups.get(key);
    if (group) group.push(entry);
    else groups.set(key, [entry]);
  }
  return groups;
}

const piecesIn = (size: string | null) =>
  Number(/(\d+)\s*ct\b/i.exec(size ?? "")?.[1]) || 1;

/**
 * The latest price for a name: exact price book name, then a hand-made link,
 * then the one price book name containing every word and ending on the same
 * word (only if exactly one does, so "Garlic" doesn't take Garlic Aioli's).
 * `change` compares with the purchase on an earlier date, per piece.
 */
export function priceFinder(entries: PriceEntry[], links: PriceLink[]) {
  const groups = byItem(entries);
  const linked = new Map(
    links.map((l) => [nameKey(l.name), nameKey(l.price_name)]),
  );
  const candidates = [...groups.keys()].map((key) => ({ key, w: words(key) }));

  function find(name: string) {
    const exact = nameKey(name);
    if (groups.has(exact)) return exact;
    const viaLink = linked.get(exact);
    if (viaLink && groups.has(viaLink)) return viaLink;
    const want = words(name.replace(/\(.*?\)/g, " "));
    if (!want.length) return null;
    const hits = candidates.filter(
      ({ w }) => w.at(-1) === want.at(-1) && want.every((x) => w.includes(x)),
    );
    return hits.length === 1 ? hits[0].key : null;
  }

  return (name: string) => {
    const key = find(name);
    if (!key) return null;
    const [latest, ...rest] = groups.get(key)!;
    const previous = latest.price_only
      ? undefined
      : rest.find((e) => !e.price_only && e.noted_on < latest.noted_on);
    const change = previous
      ? latest.price / piecesIn(latest.size) -
        previous.price / piecesIn(previous.size)
      : 0;
    return {
      itemName: latest.item_name,
      price: latest.price,
      store: latest.store,
      date: latest.noted_on,
      onSale: latest.on_sale,
      change: Math.abs(change) < 0.005 ? 0 : Math.round(change * 100) / 100,
    };
  };
}

export const money = (value: number) => `$${value.toFixed(2)}`;
