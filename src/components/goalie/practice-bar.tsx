import type { Block, Tone } from "@/lib/coach/plan";

export const TONE: Record<Tone, string> = {
  blue: "bg-[#376fc2]",
  navy: "bg-[#0f1a3a]",
  sky: "bg-[#a8c8ea]",
  gray: "bg-[#b8bec9]",
};

/** Goalie alternates are always orange. */
export const GOALIE = "bg-[#e8862a]";

/**
 * A practice as one bar: a segment per block, as wide as its minutes, in the
 * block's color. Blocks with a goalie alternate get a second, orange stripe.
 */
export function PracticeBar({
  blocks,
  className = "",
}: {
  blocks: Block[];
  className?: string;
}) {
  return (
    <div className={`flex gap-1 ${className}`} aria-hidden>
      {blocks.map((b) => (
        <div
          key={b.id}
          style={{ flexGrow: b.minutes }}
          className="flex h-3 basis-0 flex-col gap-0.5"
        >
          <div className={`flex-1 rounded-sm ${TONE[b.tone]}`} />
          {b.goalie && <div className={`flex-1 rounded-sm ${GOALIE}`} />}
        </div>
      ))}
    </div>
  );
}
