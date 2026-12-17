/** Stock statuses. Plain constants, safe for client code. */

export const STATUSES = ["ok", "low", "out"] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_LABELS: Record<Status, string> = {
  ok: "In stock",
  low: "Low",
  out: "Out",
};

export const STATUS_DOTS: Record<Status, string> = {
  ok: "🟢",
  low: "🟡",
  out: "🔴",
};

/** One tap moves along: in stock -> low -> out -> in stock. */
export const NEXT_STATUS: Record<Status, Status> = {
  ok: "low",
  low: "out",
  out: "ok",
};
