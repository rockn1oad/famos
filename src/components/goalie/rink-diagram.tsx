import { useId } from "react";

import {
  minX,
  RINK,
  type Diagram,
  type Item,
  type LineStyle,
} from "@/lib/coach/diagram";

export const INK = "#0f1a3a";
export const BLUE = "#376fc2";
export const ORANGE = "#e8862a";
const RED = "#c0392b";
const LINE_BLUE = "#2b4a9a";

const LINE_LOOK: Record<
  LineStyle,
  { color: string; width: number; dash?: string }
> = {
  skate: { color: INK, width: 0.9 },
  pass: { color: BLUE, width: 0.9, dash: "3 2" },
  shot: { color: BLUE, width: 1.5 },
};

export function viewBox(rink: Diagram["rink"]) {
  const x = minX(rink);
  return `${x} 0 ${RINK.width - x} ${RINK.height}`;
}

/** Arrow heads for the lines. `uid` keeps ids unique when several diagrams share a page. */
export function ArrowDefs({ uid }: { uid: string }) {
  return (
    <defs>
      {[
        ["ink", INK],
        ["blue", BLUE],
      ].map(([name, color]) => (
        <marker
          key={name}
          id={`${uid}-arrow-${name}`}
          viewBox="0 0 6 6"
          refX="5"
          refY="3"
          markerWidth="4"
          markerHeight="4"
          orient="auto"
          markerUnits="userSpaceOnUse"
        >
          <path d="M0 0 L6 3 L0 6 z" fill={color} />
        </marker>
      ))}
    </defs>
  );
}

/** The ice: boards, lines, circles and both nets. */
export function Rink({ uid }: { uid: string }) {
  return (
    <>
      <clipPath id={`${uid}-clip`}>
        <rect width={RINK.width} height={RINK.height} rx="28" />
      </clipPath>
      <rect
        width={RINK.width}
        height={RINK.height}
        rx="28"
        fill="#fff"
        stroke="#d5dae3"
        strokeWidth="0.8"
      />
      <g clipPath={`url(#${uid}-clip)`}>
        <rect x="99.4" width="1.2" height={RINK.height} fill={RED} />
        <rect x="74.4" width="1.2" height={RINK.height} fill={LINE_BLUE} />
        <rect x="124.4" width="1.2" height={RINK.height} fill={LINE_BLUE} />
        <rect x="10.75" width="0.5" height={RINK.height} fill={RED} />
        <rect x="188.75" width="0.5" height={RINK.height} fill={RED} />
        <circle
          cx="100"
          cy="42.5"
          r="15"
          fill="none"
          stroke={LINE_BLUE}
          strokeWidth="0.4"
        />
        <circle cx="100" cy="42.5" r="1" fill={LINE_BLUE} />
        {[31, 169].flatMap((x) =>
          [20.5, 64.5].map((y) => (
            <g key={`${x}-${y}`}>
              <circle
                cx={x}
                cy={y}
                r="15"
                fill="none"
                stroke={RED}
                strokeWidth="0.4"
                opacity="0.55"
              />
              <circle cx={x} cy={y} r="1" fill={RED} opacity="0.8" />
            </g>
          )),
        )}
        {[80, 120].flatMap((x) =>
          [20.5, 64.5].map((y) => (
            <circle
              key={`${x}-${y}`}
              cx={x}
              cy={y}
              r="0.9"
              fill={RED}
              opacity="0.8"
            />
          )),
        )}
        <path d="M11 36.5 a6 6 0 0 1 0 12 z" fill="#cfe3f7" opacity="0.9" />
        <path d="M189 36.5 a6 6 0 0 0 0 12 z" fill="#cfe3f7" opacity="0.9" />
        <rect
          x="7"
          y="39.5"
          width="4"
          height="6"
          fill="#cfe3f7"
          stroke="#6b7a99"
          strokeWidth="0.5"
        />
        <rect
          x="189"
          y="39.5"
          width="4"
          height="6"
          fill="#cfe3f7"
          stroke="#6b7a99"
          strokeWidth="0.5"
        />
      </g>
    </>
  );
}

/** One item. `hit` adds a fat invisible target so lines are easy to grab. */
export function Shape({
  item,
  uid,
  hit,
}: {
  item: Item;
  uid: string;
  hit?: boolean;
}) {
  if (item.kind === "line") {
    const look = LINE_LOOK[item.style];
    const arrow = look.color === INK ? "ink" : "blue";
    return (
      <g>
        <line
          x1={item.a.x}
          y1={item.a.y}
          x2={item.b.x}
          y2={item.b.y}
          stroke={look.color}
          strokeWidth={look.width}
          strokeDasharray={look.dash}
          strokeLinecap="round"
          markerEnd={`url(#${uid}-arrow-${arrow})`}
        />
        {hit && (
          <line
            x1={item.a.x}
            y1={item.a.y}
            x2={item.b.x}
            y2={item.b.y}
            stroke="transparent"
            strokeWidth="6"
          />
        )}
      </g>
    );
  }
  const { x, y } = item;
  switch (item.kind) {
    case "player":
      return <circle cx={x} cy={y} r="2.4" fill={INK} />;
    case "defender":
      return (
        <polygon
          points={`${x},${y - 3} ${x + 2.9},${y + 2} ${x - 2.9},${y + 2}`}
          fill={INK}
        />
      );
    case "goalie":
      return (
        <g>
          <circle cx={x} cy={y} r="2.7" fill={ORANGE} />
          <text
            x={x}
            y={y + 1.1}
            textAnchor="middle"
            fontSize="3.2"
            fontWeight="700"
            fontFamily="Arial, Helvetica, sans-serif"
            fill="#fff"
          >
            G
          </text>
        </g>
      );
    case "cone":
      return (
        <polygon
          points={`${x},${y - 2} ${x + 1.8},${y + 1.4} ${x - 1.8},${y + 1.4}`}
          fill={ORANGE}
          stroke="#fff"
          strokeWidth="0.3"
        />
      );
    case "puck":
      return (
        <circle
          cx={x}
          cy={y}
          r="1"
          fill="#111"
          stroke="#fff"
          strokeWidth="0.3"
        />
      );
    case "net":
      return (
        <rect
          x={x - 2}
          y={y - 3}
          width="4"
          height="6"
          fill="#cfe3f7"
          stroke="#6b7a99"
          strokeWidth="0.5"
        />
      );
  }
}

/** A drill diagram, as a picture. Works on the server and in the browser. */
export function RinkDiagram({
  diagram,
  className = "",
  label = "Drill diagram",
}: {
  diagram: Diagram;
  className?: string;
  label?: string;
}) {
  const uid = useId().replaceAll(":", "");
  return (
    <svg
      viewBox={viewBox(diagram.rink)}
      className={`block h-auto w-full ${className}`}
      role="img"
      aria-label={label}
    >
      <ArrowDefs uid={uid} />
      <Rink uid={uid} />
      {diagram.items.map((item) => (
        <Shape key={item.id} item={item} uid={uid} />
      ))}
    </svg>
  );
}
