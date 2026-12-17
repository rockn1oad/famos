// What each bill cost at the bank against what the budget says. Ported from
// the old app (lib/billCheck.js). Pure, so it can be unit tested.
import { addDays, daysBetween } from "../dates.ts";

export const CHECK_WINDOW_DAYS = 60;

export type CheckedBill = {
  id: string;
  type: string;
  monthly: number;
  match_text: string | null;
  check_snooze_until: string | null;
  check_note: string | null;
};

export type BankLine = { date: string; name: string; amount: number };

export type BillCheck =
  | { bill_id: string; status: "not_seen" }
  | {
      bill_id: string;
      // new_price: changed in the budget after the last charge.
      status: "ok" | "higher" | "lower" | "new_price";
      last_amount: number;
      last_date: string;
      monthly_actual: number;
      diff: number;
      biweekly: boolean;
    };

export type Snoozed = {
  bill_id: string;
  status: "snoozed";
  until: string;
  note: string | null;
};

const cents = (n: number) => Math.round(n * 100) / 100;

/**
 * `lines` are recent log entries and bank lines waiting for review.
 * `changed` is the latest price-change date per bill. Bills without a
 * match_text (or with a broken one) aren't checked.
 */
export function checkBills(
  bills: CheckedBill[],
  lines: BankLine[],
  changed: Map<string, string>,
  today: string,
): (BillCheck | Snoozed)[] {
  const patterns = new Map<string, RegExp>();
  const checked = bills.filter((b) => b.type === "bill" || b.type === "loan");
  for (const b of checked) {
    if (!b.match_text) continue;
    try {
      patterns.set(b.id, new RegExp(b.match_text, "i"));
    } catch {
      // A bad pattern just means that bill isn't checked.
    }
  }

  // Each charge belongs to one bill: the matching one with the nearest amount.
  const byBill = new Map<string, BankLine[]>();
  const since = addDays(today, -CHECK_WINDOW_DAYS);
  for (const line of lines) {
    if (line.date < since) continue;
    const [best] = checked
      .filter((b) => patterns.get(b.id)?.test(line.name))
      .sort(
        (a, b) =>
          Math.abs(a.monthly - line.amount) - Math.abs(b.monthly - line.amount),
      );
    if (best) byBill.set(best.id, [...(byBill.get(best.id) ?? []), line]);
  }

  return checked
    .filter((b) => patterns.has(b.id))
    .map((b) => {
      const result = checkOne(b, byBill.get(b.id) ?? [], changed.get(b.id));
      return b.check_snooze_until &&
        b.check_snooze_until > today &&
        result.status !== "ok"
        ? {
            bill_id: b.id,
            status: "snoozed" as const,
            until: b.check_snooze_until,
            note: b.check_note,
          }
        : result;
    });
}

function checkOne(
  bill: CheckedBill,
  lines: BankLine[],
  changed: string | undefined,
): BillCheck {
  // Charges on the same day are one payment.
  const days = new Map<string, number>();
  for (const l of lines)
    days.set(l.date, cents((days.get(l.date) ?? 0) + l.amount));
  const charges = [...days].sort(([a], [b]) => a.localeCompare(b));
  if (!charges.length) return { bill_id: bill.id, status: "not_seen" };

  const gaps = charges
    .slice(1)
    .map(([date], i) => daysBetween(charges[i][0], date))
    .sort((a, b) => a - b);
  const biweekly = gaps.length > 0 && gaps[Math.floor(gaps.length / 2)] <= 20;
  const [lastDate, lastAmount] = charges[charges.length - 1];
  const actual = cents(biweekly ? (lastAmount * 26) / 12 : lastAmount);
  const diff = cents(actual - bill.monthly);

  let status: "ok" | "higher" | "lower" | "new_price" = "ok";
  if (Math.abs(diff) > Math.max(1, bill.monthly * 0.01)) {
    status =
      changed && changed > lastDate
        ? "new_price"
        : diff > 0
          ? "higher"
          : "lower";
  }
  return {
    bill_id: bill.id,
    status,
    last_amount: lastAmount,
    last_date: lastDate,
    monthly_actual: actual,
    diff,
    biweekly,
  };
}
