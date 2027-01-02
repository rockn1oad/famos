"use client";

import { useId, useState } from "react";

import {
  ArrowDefs,
  Rink,
  Shape,
  viewBox,
  BLUE,
} from "@/components/goalie/rink-diagram";
import { Button } from "@/components/ui/button";
import {
  clampPoint,
  LINE_STYLES,
  newId,
  PLACEABLE,
  MAX_ITEMS,
  type Diagram,
  type Item,
  type LineStyle,
  type Placeable,
  type Point,
} from "@/lib/coach/diagram";

type Tool = "move" | Placeable | LineStyle;

const LABEL: Record<Tool, string> = {
  move: "Move",
  player: "Player",
  defender: "Defender",
  goalie: "Goalie",
  cone: "Cone",
  puck: "Puck",
  net: "Net",
  skate: "Skate",
  pass: "Pass",
  shot: "Shot",
};

const isLine = (tool: Tool): tool is LineStyle =>
  (LINE_STYLES as readonly string[]).includes(tool);

/**
 * Draw a drill on the rink: pick a tool, tap to place things, drag from start
 * to end for a line, drag to move. Saves into a hidden form field (`name`) as
 * JSON, so it goes with the rest of the drill form.
 */
export function DiagramEditor({
  name,
  initial,
}: {
  name: string;
  initial: Diagram | null;
}) {
  const uid = useId().replaceAll(":", "");
  const [diagram, setDiagram] = useState<Diagram>(
    initial ?? { v: 1, rink: "full", items: [] },
  );
  const [history, setHistory] = useState<Diagram[]>([]);
  const [tool, setTool] = useState<Tool>(initial ? "move" : "player");
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState<{
    style: LineStyle;
    a: Point;
    b: Point;
  } | null>(null);
  const [drag, setDrag] = useState<{
    id: string;
    handle: 0 | 1 | null;
    last: Point;
  } | null>(null);

  const { items, rink } = diagram;
  const chosen = items.find((i) => i.id === selected);

  /** A change that Undo can take back. */
  function commit(next: Diagram) {
    setHistory((h) => [...h.slice(-29), diagram]);
    setDiagram(next);
  }

  /** The drawing surface an event happened on. */
  const surface = (e: React.PointerEvent) =>
    (e.currentTarget as Element).closest("svg")!;

  function toPoint(e: React.PointerEvent): Point {
    const el = surface(e);
    const pt = el.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(el.getScreenCTM()!.inverse());
    return clampPoint({ x: p.x, y: p.y }, rink);
  }

  function onBackgroundDown(e: React.PointerEvent) {
    const p = toPoint(e);
    if (tool === "move") {
      setSelected(null);
    } else if (isLine(tool)) {
      surface(e).setPointerCapture(e.pointerId);
      setDraft({ style: tool, a: p, b: p });
    } else if (items.length < MAX_ITEMS) {
      const item: Item = { id: newId(), kind: tool, ...p };
      commit({ ...diagram, items: [...items, item] });
      setSelected(item.id);
    }
  }

  function startDrag(e: React.PointerEvent, id: string, handle: 0 | 1 | null) {
    e.stopPropagation();
    surface(e).setPointerCapture(e.pointerId);
    setSelected(id);
    setHistory((h) => [...h.slice(-29), diagram]);
    setDrag({ id, handle, last: toPoint(e) });
  }

  function onMove(e: React.PointerEvent) {
    if (draft) {
      setDraft({ ...draft, b: toPoint(e) });
    } else if (drag) {
      const p = toPoint(e);
      const { id, handle, last } = drag;
      const dx = p.x - last.x;
      const dy = p.y - last.y;
      setDrag({ ...drag, last: p });
      setDiagram((d) => ({
        ...d,
        items: d.items.map((item): Item => {
          if (item.id !== id) return item;
          const shift = (q: Point) =>
            clampPoint({ x: q.x + dx, y: q.y + dy }, d.rink);
          if (item.kind !== "line") return { ...item, ...shift(item) };
          if (handle === 0) return { ...item, a: p };
          if (handle === 1) return { ...item, b: p };
          return { ...item, a: shift(item.a), b: shift(item.b) };
        }),
      }));
    }
  }

  function onUp() {
    if (draft) {
      const length = Math.hypot(draft.b.x - draft.a.x, draft.b.y - draft.a.y);
      if (length >= 4 && items.length < MAX_ITEMS) {
        const line: Item = {
          id: newId(),
          kind: "line",
          style: draft.style,
          a: draft.a,
          b: draft.b,
        };
        commit({ ...diagram, items: [...items, line] });
        setSelected(line.id);
      }
      setDraft(null);
    }
    setDrag(null);
  }

  function remove() {
    if (!selected) return;
    commit({ ...diagram, items: items.filter((i) => i.id !== selected) });
    setSelected(null);
  }

  function undo() {
    const previous = history.at(-1);
    if (!previous) return;
    setHistory((h) => h.slice(0, -1));
    setDiagram(previous);
    setSelected(null);
  }

  const tools: Tool[] = ["move", ...PLACEABLE, ...LINE_STYLES];

  return (
    <div
      className="flex flex-col gap-2"
      tabIndex={0}
      onKeyDown={(e) => {
        if ((e.key === "Delete" || e.key === "Backspace") && selected) {
          e.preventDefault();
          remove();
        }
      }}
    >
      <input
        type="hidden"
        name={name}
        value={items.length > 0 ? JSON.stringify(diagram) : ""}
      />

      <div
        className="flex flex-wrap gap-1.5"
        role="toolbar"
        aria-label="Diagram tools"
      >
        {tools.map((t) => (
          <Button
            key={t}
            type="button"
            size="sm"
            variant={tool === t ? "default" : "outline"}
            aria-pressed={tool === t}
            onClick={() => setTool(t)}
          >
            {LABEL[t]}
          </Button>
        ))}
      </div>

      <svg
        viewBox={viewBox(rink)}
        className="block h-auto w-full touch-none rounded-2xl border bg-white select-none"
        style={{ cursor: tool === "move" ? "default" : "crosshair" }}
        onPointerDown={onBackgroundDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <ArrowDefs uid={uid} />
        <Rink uid={uid} />
        {items.map((item) => (
          <g
            key={item.id}
            style={{ pointerEvents: tool === "move" ? "auto" : "none" }}
            onPointerDown={(e) => startDrag(e, item.id, null)}
          >
            <Shape item={item} uid={uid} hit />
            {item.id === selected && item.kind !== "line" && (
              <circle
                cx={item.x}
                cy={item.y}
                r="4.2"
                fill="none"
                stroke={BLUE}
                strokeWidth="0.6"
                strokeDasharray="1.5 1"
              />
            )}
          </g>
        ))}
        {chosen?.kind === "line" &&
          tool === "move" &&
          ([chosen.a, chosen.b] as const).map((p, i) => (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r="2.6"
              fill="#fff"
              stroke={BLUE}
              strokeWidth="0.8"
              style={{ cursor: "grab" }}
              onPointerDown={(e) => startDrag(e, chosen.id, i as 0 | 1)}
            />
          ))}
        {draft && (
          <Shape
            uid={uid}
            item={{
              id: "draft",
              kind: "line",
              style: draft.style,
              a: draft.a,
              b: draft.b,
            }}
          />
        )}
      </svg>

      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={history.length === 0}
          onClick={undo}
        >
          Undo
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!selected}
          onClick={remove}
        >
          Delete selected
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={items.length === 0}
          onClick={() => {
            if (window.confirm("Clear the whole diagram?")) {
              commit({ ...diagram, items: [] });
              setSelected(null);
            }
          }}
        >
          Clear
        </Button>
        <span className="mx-1 h-5 w-px bg-border" aria-hidden />
        {(["full", "half"] as const).map((r) => (
          <Button
            key={r}
            type="button"
            size="sm"
            variant={rink === r ? "default" : "outline"}
            aria-pressed={rink === r}
            onClick={() => commit({ ...diagram, rink: r })}
          >
            {r === "full" ? "Full rink" : "Half rink"}
          </Button>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        {isLine(tool)
          ? "Drag on the rink from where the line starts to where it ends."
          : tool === "move"
            ? "Drag things to move them. Tap one to select it."
            : `Tap the rink to place a ${LABEL[tool].toLowerCase()}.`}
      </p>
    </div>
  );
}
