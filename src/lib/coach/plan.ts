import { parseDiagram, type Diagram } from "./diagram.ts";

/** Turns a practice's drills into timed blocks for the coach page. */

export type Tone = "blue" | "navy" | "sky" | "gray";

/** What the goalies do in a block when it differs from the team's drill. */
export type GoalieAlternate = {
  name: string;
  description: string | null;
  videoUrl: string | null;
  /** An uploaded video: where it's stored, and (set by the page) a link to play it. */
  videoPath: string | null;
  videoSrc?: string | null;
  diagram: Diagram | null;
};

export type Block = {
  id: string;
  name: string;
  focus: string | null;
  description: string | null;
  videoUrl: string | null;
  videoPath: string | null;
  videoSrc?: string | null;
  diagram: Diagram | null;
  minutes: number;
  /** Minutes from the start of practice to the start of this block. */
  start: number;
  tone: Tone;
  goalie: GoalieAlternate | null;
};

type DrillInfo = {
  name: string;
  focus: string | null;
  description: string | null;
  video_url: string | null;
  video_path?: string | null;
  diagram?: unknown;
};

export type DrillRow = {
  id: string;
  minutes: number;
  drill: DrillInfo | null;
  goalie_drill?: DrillInfo | null;
};

const BREAKS = /\b(water|break|huddle|cool[ -]?down)\b/i;
const TONES: Tone[] = ["blue", "navy", "sky"];

export function buildBlocks(rows: DrillRow[]): Block[] {
  const focuses: string[] = [];
  let start = 0;
  return rows.map((r) => {
    const name = r.drill?.name ?? "Drill";
    const focus = r.drill?.focus ?? null;
    let tone: Tone = "blue";
    if (BREAKS.test(name)) tone = "gray";
    else if (focus) {
      if (!focuses.includes(focus)) focuses.push(focus);
      tone = TONES[focuses.indexOf(focus) % TONES.length];
    }
    const block: Block = {
      id: r.id,
      name,
      focus,
      description: r.drill?.description ?? null,
      videoUrl: r.drill?.video_url ?? null,
      videoPath: r.drill?.video_path ?? null,
      diagram: parseDiagram(r.drill?.diagram),
      minutes: r.minutes,
      start,
      tone,
      goalie: r.goalie_drill
        ? {
            name: r.goalie_drill.name,
            description: r.goalie_drill.description,
            videoUrl: r.goalie_drill.video_url,
            videoPath: r.goalie_drill.video_path ?? null,
            diagram: parseDiagram(r.goalie_drill.diagram),
          }
        : null,
    };
    start += r.minutes;
    return block;
  });
}

/** 600 -> "10:00", 59 -> "0:59". */
export function clock(totalSeconds: number) {
  const s = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

/** The ids with one moved a place earlier (-1) or later (1); unchanged at the ends. */
export function moveId(order: string[], id: string, direction: -1 | 1) {
  const at = order.indexOf(id);
  const to = at + direction;
  if (at < 0 || to < 0 || to >= order.length) return order;
  const next = [...order];
  [next[at], next[to]] = [next[to], next[at]];
  return next;
}
