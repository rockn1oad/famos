// Bank, card and Wealthsimple CSV exports. Ported from the old app
// (lib/csvParse.js, lib/bankStatementParser.js, lib/financeCategoryGuess.js and
// routes/financeImport.js). Pure, so it can be unit tested.
//
// Move keys must stay exactly as the old app built them: they're how a line
// that already changed a balance is recognised in a later file.
import { daysBetween } from "../dates.ts";
import type { LogCategory } from "./categories.ts";

export const SOURCES = ["capital_one", "wealthsimple", "generic"] as const;
export type Source = (typeof SOURCES)[number];

type Row = Record<string, string>;

const cents = (n: number) => Math.round(n * 100) / 100;

/** Quoted fields, embedded commas and newlines, "" escapes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const endRow = () => {
    rows.push([...row, field]);
    row = [];
    field = "";
  };

  const clean = text.replace(/^﻿/, "");
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (clean[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n") endRow();
    else if (c !== "\r") field += c;
  }
  if (field || row.length) endRow();
  return rows.filter((r) => r.some((f) => f.trim() !== ""));
}

// Wealthsimple's newer chequing export uses different columns; each row is
// translated to the older activities shape so one set of rules handles both.
function wsActivity(type: string, sub: string, payee: string) {
  const t = type.toLowerCase();
  const s = sub.toLowerCase();
  if (t === "internal transfer") return ["MoneyMovement", "TRANSFER_TF"];
  if (t === "interest") return ["Interest", "-"];
  if (t === "prepaid card" || t === "spend") return ["Spend", "SPEND"];
  if (t === "deposit")
    return ["MoneyMovement", s === "e transfer" ? "E_TRFIN" : "AFT_IN"];
  if (t === "withdrawal") {
    if (s === "e transfer") return ["MoneyMovement", "E_TRFOUT"];
    // The card's purchases come in through its own file.
    if (s === "bill pay" && /capital one/i.test(payee))
      return ["MoneyMovement", "CARD_PAYMENT"];
    return ["MoneyMovement", s === "bill pay" ? "OBP_OUT" : "AFT_OUT"];
  }
  return [type || "Other", sub || "-"];
}

function readStatement(text: string): { headers: string[]; records: Row[] } {
  const rows = parseCsv(text);
  const headers = (rows[0] ?? []).map((h) => h.trim());
  const records = rows
    .slice(1)
    .map((r) =>
      Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? "").trim()])),
    );

  const lower = headers.map((h) => h.toLowerCase());
  const newWs = ["transaction_date", "transaction_type", "account_number"];
  if (!newWs.every((h) => lower.includes(h))) return { headers, records };

  return {
    headers: [
      "effective_date",
      "effective_time",
      "account_id",
      "account_type",
      "activity_type",
      "activity_sub_type",
      "description",
      "net_cash_amount",
    ],
    records: records.map((r) => {
      const [type, sub] = wsActivity(
        r.transaction_type ?? "",
        r.transaction_sub_type ?? "",
        r.payee ?? "",
      );
      const what = [r.transaction_type, r.transaction_sub_type]
        .filter(Boolean)
        .join(" · ");
      const name = r.payee || what;
      return {
        effective_date: r.transaction_date,
        effective_time: r.transaction_time ?? "",
        account_id: r.account_number,
        account_type: r.account_type || "Chequing",
        activity_type: type,
        activity_sub_type: sub,
        description: sub === "CARD_PAYMENT" ? `${name} — card payment` : name,
        net_cash_amount: r.amount,
      };
    }),
  };
}

function column(headers: string[], candidates: string[]) {
  const lower = headers.map((h) => h.toLowerCase());
  const found = candidates.find((c) => lower.includes(c));
  return found ? headers[lower.indexOf(found)] : null;
}

const HEADERS = {
  date: [
    "date",
    "transaction date",
    "posted date",
    "trans date",
    "transaction posted date",
    "effective_at",
    "effective_date",
  ],
  description: [
    "description",
    "merchant",
    "details",
    "transaction description",
    "name",
    "payee",
  ],
  amount: ["amount", "transaction amount", "net_cash_amount"],
  debit: ["debit", "withdrawal", "money out", "debit amount"],
  credit: ["credit", "deposit", "money in", "credit amount"],
  account: ["account_id", "account"],
};

export function normalizeDate(raw: string | undefined) {
  const s = (raw ?? "").trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const pad = (v: string) => v.padStart(2, "0");
  let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[3]}-${pad(m[1])}-${pad(m[2])}`;
  m = s.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  const parsed = new Date(s);
  return isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
}

export function parseAmount(raw: string | undefined) {
  if (!raw) return null;
  const cleaned = raw.replace(/[$,]/g, "").trim();
  const n = parseFloat(cleaned.replace(/[()]/g, ""));
  if (isNaN(n)) return null;
  return /^\(.*\)$/.test(cleaned) ? -n : n;
}

// Never "spending": transfers between the household's own accounts, interest,
// deposits and promo credits.
const SKIP_ACTIVITY = new Set([
  "MoneyMovement:TRANSFER_TF",
  "MoneyMovement:AFT_IN",
  "Interest:-",
  "BonusPayment:CASHBACK",
  "BonusPayment:GIVEAWAY",
]);

export type BankRow = {
  date: string;
  description: string;
  /** Positive is money out (a purchase). */
  amount: number;
  subType: string | null;
  cardLabel: string | null;
};

export type Statement =
  { error: string } | { rows: BankRow[]; debitCredit: boolean };

export function parseStatement(text: string): Statement {
  const { headers, records } = readStatement(text);
  const date = column(headers, HEADERS.date);
  const description = column(headers, HEADERS.description);
  const amount = column(headers, HEADERS.amount);
  const debit = column(headers, HEADERS.debit);
  const credit = column(headers, HEADERS.credit);
  if (!date || !description || !(amount || debit || credit)) {
    return {
      error: "Couldn't find date, description and amount columns in this file.",
    };
  }
  const accountType = column(headers, ["account_type"]);
  const type = column(headers, ["activity_type"]);
  const subType = column(headers, ["activity_sub_type"]);

  const rows = records.flatMap((r): BankRow[] => {
    const day = normalizeDate(r[date]);
    let value: number | null;
    if (amount) value = parseAmount(r[amount]);
    else {
      const out = parseAmount(debit ? r[debit] : undefined);
      const back = parseAmount(credit ? r[credit] : undefined);
      value = out ? Math.abs(out) : back != null ? -Math.abs(back) : null;
    }
    // Only Chequing holds spending; TFSA and the rest are investments.
    const invested =
      !!accountType &&
      !!r[accountType] &&
      r[accountType].toLowerCase() !== "chequing";
    const sub = subType ? r[subType] || null : null;
    const skip =
      invested ||
      (!!type && !!r[type] && SKIP_ACTIVITY.has(`${r[type]}:${sub || "-"}`));
    if (!day || !r[description] || value == null || skip) return [];
    return [
      {
        date: day,
        description: r[description],
        amount: value,
        subType: sub,
        cardLabel: r.Category || null,
      },
    ];
  });
  return { rows, debitCredit: !amount };
}

export type WsMove = {
  key: string;
  account_id: string;
  date: string;
  amount: number;
  description: string;
};

/** Every Wealthsimple row as a signed movement on its own account (pocket). */
export function wealthsimpleMoves(text: string): WsMove[] {
  const { headers, records } = readStatement(text);
  const date = column(headers, HEADERS.date);
  const account = column(headers, HEADERS.account);
  const amount = column(headers, HEADERS.amount);
  const description = column(headers, HEADERS.description);
  const time = column(headers, ["effective_time"]);
  if (!date || !account || !amount) return [];

  const seen = new Map<string, number>();
  return records.flatMap((r) => {
    const day = normalizeDate(r[date]);
    const value = parseAmount(r[amount]);
    if (!day || value == null || !r[account]) return [];
    const what = description ? r[description] : "";
    const base = [r[account], day, time ? r[time] : "", value, what].join("|");
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return [
      {
        key: `${base}|${n}`,
        account_id: r[account],
        date: day,
        amount: value,
        description: what,
      },
    ];
  });
}

export type CardMove = {
  key: string;
  date: string;
  amount: number;
  description: string;
};

/** Every card line: purchases (+), payments and refunds (−). */
export function cardMoves(rows: BankRow[]): CardMove[] {
  const seen = new Map<string, number>();
  return rows.map((r) => {
    const base = `${r.date}|${r.description}|${r.amount}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return {
      key: `${base}|${n}`,
      date: r.date,
      amount: r.amount,
      description: r.description,
    };
  });
}

// First match wins. No match is left empty: a wrong guess is worse than asking.
const KEYWORDS: [LogCategory, string[]][] = [
  [
    "interest",
    [
      "interest charge",
      "purchase interest",
      "cash advance interest",
      "annual fee",
      "late fee",
      "late payment fee",
      "over limit fee",
      "overlimit fee",
      "nsf fee",
    ],
  ],
  ["business", ["platform.sh", "upsun"]],
  [
    "dog",
    [
      "pet valu",
      "petsmart",
      "pet smart",
      "vet clinic",
      "veterinar",
      "animal hospital",
    ],
  ],
  [
    "utilities",
    [
      "nb power",
      "eastlink",
      "enbridge",
      "bell aliant",
      "bell mobility",
      "rogers",
      "telus",
      "xplore",
      "fido",
      "koodo",
      "virgin plus",
      "videotron",
      "efficiency nb",
      "moncton water",
    ],
  ],
  [
    "gas",
    [
      "costco gas",
      "fast fuel",
      "couche-tard",
      "couche tard",
      "irving",
      "circle k",
      "esso",
      "petro-canada",
      "petro canada",
      "ultramar",
      "co-op gas",
      "chevron",
    ],
  ],
  [
    "spending",
    [
      "canteen",
      "snack bar",
      "tim hortons",
      "tims ",
      "mcdonald",
      "a&w",
      "wendy",
      "subway",
      "harvey",
      "pizza",
      "dairy queen",
      "starbucks",
      "booster juice",
      "restaurant",
      "resto",
      "grill",
      "bistro",
      "cinema",
      "cineplex",
      "landmark",
      "theatre",
      "movie",
      "7-eleven",
      "shell c",
      "needs convenience",
      "convenience",
      "mac's",
    ],
  ],
  [
    "grocery",
    [
      "sobeys",
      "superstore",
      "atlantic superstore",
      "costco",
      "food basics",
      "independent",
      "freshco",
      "foodland",
      "iga",
      "meat market",
      "old fashion meat",
      "dollarama",
    ],
  ],
  [
    "family",
    [
      "maritime source",
      "codiac",
      "hockey",
      "soccer",
      "sports excellence",
      "arena",
      "sportpy",
      "lewisville",
      "long & mcquade",
    ],
  ],
  [
    "home",
    [
      "canadian tire",
      "home depot",
      "rona",
      "kent building",
      "kent moncton",
      "elmwood",
      "bldg centre",
      "home hardware",
    ],
  ],
  [
    "car",
    [
      "mechanic",
      "tire",
      "auto parts",
      "canadian tire auto",
      "car wash",
      "mr lube",
      "jiffy lube",
      "snb",
      "service new brunswick",
    ],
  ],
  [
    "vacation",
    ["airbnb", "hotel", "expedia", "air canada", "westjet", "booking.com"],
  ],
];

export function guessCategory(description: string): LogCategory | null {
  const text = description.toLowerCase();
  return (
    KEYWORDS.find(([, words]) => words.some((w) => text.includes(w)))?.[0] ??
    null
  );
}

// Money moving between your own accounts, not a purchase.
const PAYMENT_WORDS = [
  "payment thank you",
  "payment - thank you",
  "autopay",
  "pre-authorized payment",
  "preauthorized payment",
  "online banking payment",
  "bill payment",
  "transfer to",
  "transfer from",
  "internal transfer",
];

export const looksLikePayment = (description: string) =>
  PAYMENT_WORDS.some((w) => description.toLowerCase().includes(w));

export type PreviewRow = {
  date: string;
  description: string;
  amount: number;
  category: LogCategory | null;
  possible_duplicate: boolean;
  likely_payment: boolean;
  card_only: boolean;
  include: boolean;
};

export type Receipt = { receipt_date: string; kind: string; total: number };

const money = (date: string, amount: number) =>
  `${date}|${Math.round(amount * 100)}`;

const fromCardLabel = (label: string | null): LogCategory | null =>
  label === "Gas/Automotive"
    ? "gas"
    : label === "Other Travel"
      ? "vacation"
      : null;

/**
 * The editable preview. `known` is what's already in the log or the review
 * queue; `card` is an optional card file that names bank bill payments.
 */
export function previewRows(
  statement: { rows: BankRow[]; debitCredit: boolean },
  known: { date: string; amount: number }[],
  receipts: Receipt[],
  card?: BankRow[],
) {
  const existing = new Set(known.map((k) => money(k.date, k.amount)));
  const used = new Set<Receipt>();
  // A charge equal to a Costco receipt, paid within ten days, is that trip.
  const costco = (date: string, amount: number) => {
    const hit = receipts.find((r) => {
      const days = daysBetween(r.receipt_date, date);
      return (
        !used.has(r) &&
        Math.abs(r.total - amount) <= 0.005 &&
        days >= 0 &&
        days <= 10
      );
    });
    if (hit) used.add(hit);
    return hit;
  };

  const rows: PreviewRow[] = statement.rows.map((t) => {
    // SPEND, OBP_OUT and AFT_OUT are confirmed money out, whatever the words.
    const spend = ["SPEND", "OBP_OUT", "AFT_OUT"].includes(t.subType ?? "");
    const payment = !spend && looksLikePayment(t.description);
    // A sign only clearly means "credit" with separate debit/credit columns.
    const credit = statement.debitCredit && t.amount < 0;
    const transfer = ["E_TRFIN", "E_TRFOUT", "CARD_PAYMENT"].includes(
      t.subType ?? "",
    );
    const likely = payment || credit || transfer;
    const amount = Math.abs(t.amount);
    const receipt = likely ? undefined : costco(t.date, amount);
    const duplicate = existing.has(money(t.date, amount));
    const fuel = receipt?.kind === "fuel";
    return {
      date: t.date,
      description: receipt
        ? `Costco ${fuel ? "gas" : "groceries"} (${receipt.receipt_date})`
        : t.description,
      amount,
      category: receipt
        ? fuel
          ? "gas"
          : "grocery"
        : guessCategory(t.description),
      possible_duplicate: duplicate,
      likely_payment: likely,
      card_only: false,
      include: !likely && !duplicate,
    };
  });

  let matched = 0;
  let cardOnly = 0;
  if (card) {
    const purchases = card.filter(
      (c) =>
        c.amount > 0 &&
        !/payment/i.test(c.description) &&
        !/payment/i.test(c.cardLabel ?? ""),
    );
    const taken = new Set<BankRow>();
    const tidy = (d: string) => d.replace(/\s+/g, " ").trim();
    // Earliest bank rows claim first, so a repeated amount pairs in order.
    const bank = rows
      .filter((t) => !t.likely_payment || t.include)
      .sort((a, b) => a.date.localeCompare(b.date));
    for (const t of bank) {
      if (/^Costco/.test(t.description)) continue;
      const [hit] = purchases
        .filter((c) => {
          const days = daysBetween(c.date, t.date);
          return (
            !taken.has(c) &&
            Math.abs(c.amount - t.amount) < 0.005 &&
            days >= -1 &&
            days <= 12
          );
        })
        .sort(
          (a, b) =>
            Math.abs(daysBetween(a.date, t.date)) -
            Math.abs(daysBetween(b.date, t.date)),
        );
      if (!hit) continue;
      taken.add(hit);
      t.description = tidy(hit.description);
      t.category =
        guessCategory(hit.description) ?? fromCardLabel(hit.cardLabel);
      matched++;
    }
    // Card purchases no bank row accounts for: listed, but unticked.
    for (const c of purchases) {
      if (taken.has(c) || existing.has(money(c.date, c.amount))) continue;
      rows.push({
        date: c.date,
        description: tidy(c.description),
        amount: c.amount,
        category: guessCategory(c.description) ?? fromCardLabel(c.cardLabel),
        possible_duplicate: false,
        likely_payment: false,
        card_only: true,
        include: false,
      });
      cardOnly++;
    }
  }
  return { rows, matched, cardOnly };
}

export type PocketFund = {
  id: string;
  name: string;
  saved: number;
  ws_account_id: string | null;
  ws_account_number: string | null;
};

/**
 * What a Wealthsimple file would do to each pocket: movements dated after the
 * balances were last set from the app, and not applied before.
 */
export function pocketSummary(
  moves: WsMove[],
  funds: PocketFund[],
  applied: Set<string>,
  asOf: string,
) {
  const byAccount = new Map<string, PocketFund>();
  for (const f of funds) {
    if (f.ws_account_id) byAccount.set(f.ws_account_id, f);
    if (f.ws_account_number) byAccount.set(f.ws_account_number, f);
  }
  const perFund = new Map<string, { fund: PocketFund; delta: number }>();
  const unmapped = new Map<string, number>();
  const fresh: (WsMove & { fund_id: string })[] = [];
  for (const m of moves) {
    if (m.date <= asOf || applied.has(m.key)) continue;
    const fund = byAccount.get(m.account_id);
    if (!fund) {
      unmapped.set(m.account_id, (unmapped.get(m.account_id) ?? 0) + 1);
      continue;
    }
    const p = perFund.get(fund.id) ?? { fund, delta: 0 };
    p.delta = cents(p.delta + m.amount);
    perFund.set(fund.id, p);
    fresh.push({ ...m, fund_id: fund.id });
  }
  return {
    funds: [...perFund.values()].map(({ fund, delta }) => ({
      id: fund.id,
      name: fund.name,
      saved: fund.saved,
      delta,
      after: cents(fund.saved + delta),
    })),
    unmapped: [...unmapped].map(([account_id, rows]) => ({ account_id, rows })),
    moves: fresh,
  };
}

/** What's owed on the card, and what this file adds to it. */
export function cardSummary(
  moves: CardMove[],
  balance: { as_of: string; base: number },
  counted: { key: string; date: string; amount: number }[],
) {
  const owed = counted
    .filter((c) => c.date > balance.as_of)
    .reduce((a, c) => a + c.amount, balance.base);
  const applied = new Set(counted.map((c) => c.key));
  const fresh = moves.filter(
    (m) => m.date > balance.as_of && !applied.has(m.key),
  );
  const sum = (ns: number[]) => cents(ns.reduce((a, n) => a + n, 0));
  const purchases = sum(fresh.map((m) => Math.max(m.amount, 0)));
  const payments = sum(fresh.map((m) => Math.max(-m.amount, 0)));
  return {
    as_of: balance.as_of,
    owed: cents(owed),
    purchases,
    payments,
    after: cents(owed + purchases - payments),
    moves: fresh,
  };
}
