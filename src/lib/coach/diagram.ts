/**
 * A drill diagram: things placed on a rink, saved as small JSON on the drill
 * (goalie_drills.diagram) and drawn by components/goalie/rink-diagram.tsx.
 *
 * Coordinates are feet on a full NHL rink: x 0-200 (goal line to goal line is
 * 11-189), y 0-85. The "half" view just crops to x 100-200, so switching the
 * view never moves anything.
 */

export const RINK = { width: 200, height: 85 } as const;

export const PLACEABLE = [
  "player",
  "defender",
  "goalie",
  "cone",
  "puck",
  "net",
] as const;
export const LINE_STYLES = ["skate", "pass", "shot"] as const;

export type Placeable = (typeof PLACEABLE)[number];
export type LineStyle = (typeof LINE_STYLES)[number];
export type Point = { x: number; y: number };

export type Item =
  | { id: string; kind: Placeable; x: number; y: number }
  | { id: string; kind: "line"; style: LineStyle; a: Point; b: Point };

export type Diagram = {
  v: 1;
  rink: "full" | "half";
  items: Item[];
};

export const MAX_ITEMS = 60;

/** Where the drawing starts: the half view shows only the right half. */
export const minX = (rink: Diagram["rink"]) => (rink === "half" ? 100 : 0);

export function clampPoint(p: Point, rink: Diagram["rink"] = "full"): Point {
  const round = (n: number) => Math.round(n * 10) / 10;
  return {
    x: round(Math.min(RINK.width, Math.max(minX(rink), p.x))),
    y: round(Math.min(RINK.height, Math.max(0, p.y))),
  };
}

export function newId() {
  return Math.random().toString(36).slice(2, 10);
}

const num = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

function point(v: unknown): Point | null {
  if (!v || typeof v !== "object") return null;
  const { x, y } = v as Record<string, unknown>;
  const px = num(x);
  const py = num(y);
  return px === null || py === null ? null : clampPoint({ x: px, y: py });
}

/**
 * Whatever came out of the database or a form, as a safe Diagram, or null when
 * there is nothing to draw. Bad items are dropped, never thrown on, so a
 * damaged diagram can't take a page down.
 */
export function parseDiagram(input: unknown): Diagram | null {
  let data = input;
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      return null;
    }
  }
  if (!data || typeof data !== "object") return null;
  const raw = data as Record<string, unknown>;
  if (raw.v !== 1 || !Array.isArray(raw.items)) return null;

  const items: Item[] = [];
  for (const [i, entry] of raw.items.slice(0, MAX_ITEMS).entries()) {
    if (!entry || typeof entry !== "object") continue;
    const e = entry as Record<string, unknown>;
    const id =
      typeof e.id === "string" && e.id.length > 0 && e.id.length <= 20
        ? e.id
        : `i${i}`;
    if ((PLACEABLE as readonly unknown[]).includes(e.kind)) {
      const p = point(e);
      if (p) items.push({ id, kind: e.kind as Placeable, ...p });
    } else if (
      e.kind === "line" &&
      (LINE_STYLES as readonly unknown[]).includes(e.style)
    ) {
      const a = point(e.a);
      const b = point(e.b);
      if (a && b)
        items.push({ id, kind: "line", style: e.style as LineStyle, a, b });
    }
  }
  if (items.length === 0) return null;
  return { v: 1, rink: raw.rink === "half" ? "half" : "full", items };
}
