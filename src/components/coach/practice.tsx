"use client";

import { ArrowLeft, Zap } from "lucide-react";
import Image from "next/image";
import { useEffect, useReducer } from "react";

import { GoalieHelmet } from "@/components/goalie/goalie-helmet";
import { GOALIE, PracticeBar, TONE } from "@/components/goalie/practice-bar";
import { RinkDiagram } from "@/components/goalie/rink-diagram";
import type { Block } from "@/lib/coach/plan";
import { clock } from "@/lib/coach/plan";
import {
  initialRunner,
  projectedFinish,
  reduceRunner,
} from "@/lib/coach/runner";

function Logo({ src }: { src: string | null }) {
  return (
    <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white">
      {src ? (
        <Image
          src={src}
          alt=""
          width={64}
          height={64}
          className="size-full object-contain"
        />
      ) : (
        <Zap className="size-8 text-[#376fc2]" aria-hidden />
      )}
    </div>
  );
}

/**
 * The practice on a phone: the plan, and a full-screen clock for each drill.
 * TODO (UX): plain working version of Denis's mockups.
 */
export function Practice({
  team,
  day,
  title,
  notes,
  logo,
  blocks,
}: {
  team: string;
  day: string;
  title: string;
  notes: string | null;
  logo: string | null;
  blocks: Block[];
}) {
  const mins = blocks.map((b) => b.minutes);
  const total = mins.reduce((sum, m) => sum + m, 0);
  const [s, dispatch] = useReducer(
    (
      state: ReturnType<typeof initialRunner>,
      action: Parameters<typeof reduceRunner>[1],
    ) => reduceRunner(state, action, mins),
    mins,
    initialRunner,
  );

  useEffect(() => {
    if (!s.running) return;
    const timer = setInterval(() => dispatch({ type: "tick" }), 1000);
    return () => clearInterval(timer);
  }, [s.running]);

  if (blocks.length === 0) {
    return (
      <div className="flex-1 bg-[#eef0f4] p-6">
        <p className="mx-auto max-w-md text-[#4b5565]">
          This practice has no drills yet.
        </p>
      </div>
    );
  }

  if (s.view === "block") {
    const block = blocks[s.cur];
    const next = blocks[s.cur + 1];
    const finish = projectedFinish(s, mins);
    const diff = finish - total * 60;
    const pace =
      diff === 0
        ? `On pace to finish at ${clock(finish)}`
        : diff > 0
          ? `${clock(diff)} over plan. Finish at ${clock(finish)}`
          : `${clock(-diff)} ahead. Finish at ${clock(finish)}`;
    return (
      <div className="flex flex-1 flex-col bg-[#0f1a3a] text-white">
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 p-5">
          <div className="flex items-center justify-between text-[#a8c8ea]">
            <button
              type="button"
              onClick={() => dispatch({ type: "back" })}
              className="flex items-center gap-1.5 text-lg font-semibold"
            >
              <ArrowLeft className="size-5" aria-hidden /> Plan
            </button>
            <span className="text-lg font-semibold">
              Block {s.cur + 1} of {blocks.length}
            </span>
            <Logo src={logo} />
          </div>
          <h1 className="text-4xl leading-tight font-bold">{block.name}</h1>
          <p className="text-center text-[9rem] leading-none font-bold tabular-nums">
            {clock(s.remaining)}
          </p>
          <p className="text-center text-lg font-semibold text-[#a8c8ea]">
            {pace}
          </p>
          {block.diagram && (
            <RinkDiagram
              diagram={block.diagram}
              label={`Diagram: ${block.name}`}
            />
          )}
          {block.description && (
            <p className="rounded-xl bg-[#1d2b55] p-4 text-lg whitespace-pre-line">
              {block.description}
            </p>
          )}
          {block.videoSrc && (
            <video
              src={block.videoSrc}
              controls
              playsInline
              preload="metadata"
              className="w-full rounded-xl bg-black"
            />
          )}
          {block.videoUrl && (
            <a
              href={block.videoUrl}
              target="_blank"
              rel="noreferrer"
              className="text-lg font-semibold text-[#a8c8ea] underline"
            >
              Watch the drill
            </a>
          )}
          {block.goalie && (
            <div className="flex gap-3 rounded-xl border border-[#e8862a] bg-[#3a2a22] p-4">
              <GoalieHelmet className="mt-0.5 size-8 shrink-0 text-[#f2a45a]" />
              <div>
                <p className="text-sm font-semibold tracking-wide text-[#f2a45a] uppercase">
                  Goalies do this instead
                </p>
                <p className="text-xl font-bold">{block.goalie.name}</p>
                {block.goalie.description && (
                  <p className="text-lg whitespace-pre-line">
                    {block.goalie.description}
                  </p>
                )}
                {block.goalie.diagram && (
                  <RinkDiagram
                    diagram={block.goalie.diagram}
                    label={`Goalie diagram: ${block.goalie.name}`}
                    className="mt-2 rounded-lg"
                  />
                )}
                {block.goalie.videoSrc && (
                  <video
                    src={block.goalie.videoSrc}
                    controls
                    playsInline
                    preload="metadata"
                    className="mt-2 w-full rounded-lg bg-black"
                  />
                )}
                {block.goalie.videoUrl && (
                  <a
                    href={block.goalie.videoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-lg font-semibold text-[#f2a45a] underline"
                  >
                    Watch the goalie drill
                  </a>
                )}
              </div>
            </div>
          )}
          <p className="text-lg text-[#c7d0e5]">
            {s.done ? (
              "Practice finished."
            ) : next ? (
              <>
                Next:{" "}
                <b className="text-white">
                  {next.name} · {next.minutes} min
                </b>
              </>
            ) : (
              "This is the last drill."
            )}
          </p>
          <div className="mt-auto flex flex-col gap-3 pt-4">
            <div className="grid grid-cols-3 gap-3">
              {[
                ["−1 min", () => dispatch({ type: "adjust", seconds: -60 })],
                ["+1 min", () => dispatch({ type: "adjust", seconds: 60 })],
                [
                  next ? "Next drill" : "Finish",
                  () => dispatch({ type: "next" }),
                ],
              ].map(([label, onClick]) => (
                <button
                  key={label as string}
                  type="button"
                  onClick={onClick as () => void}
                  className="rounded-xl border border-[#4a5a8a] py-4 text-lg font-semibold"
                >
                  {label as string}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => dispatch({ type: "toggle" })}
              className="rounded-2xl bg-[#376fc2] py-5 text-2xl font-bold"
            >
              {s.running ? "Pause" : s.run > 0 ? "Resume clock" : "Start clock"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const started = s.run > 0 || s.running || s.cur > 0;
  return (
    <div className="flex flex-1 flex-col bg-[#eef0f4] text-[#0f1a3a]">
      <header className="bg-[#0f1a3a] pb-5 text-white">
        <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-5 pt-6">
          <div className="flex items-center gap-4">
            <Logo src={logo} />
            <div>
              <p className="text-lg font-semibold text-[#c7d0e5]">
                {team} · {day}
              </p>
              <h1 className="text-4xl leading-tight font-bold">{title}</h1>
            </div>
          </div>
          <PracticeBar blocks={blocks} className="rounded-lg bg-white p-1" />
          <div className="flex justify-between text-base font-semibold text-[#c7d0e5]">
            <span>0:00</span>
            <span>
              {total} min · {blocks.length} blocks
            </span>
            <span>{clock(total * 60)}</span>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 p-4">
        {notes && (
          <p className="rounded-xl bg-white p-4 text-lg whitespace-pre-line">
            {notes}
          </p>
        )}
        {blocks.map((b, i) => (
          <button
            key={b.id}
            type="button"
            onClick={() => dispatch({ type: "open", index: i })}
            className={`flex flex-col gap-2 rounded-2xl border bg-white p-4 text-left ${
              started && i === s.cur
                ? "border-[#376fc2] ring-2 ring-[#376fc2]"
                : "border-[#d9dde5]"
            }`}
          >
            <span className="flex items-center gap-4">
              <span className="w-14 text-3xl font-bold tabular-nums">
                {clock(b.start * 60)}
              </span>
              <span className={`h-10 w-1.5 rounded-full ${TONE[b.tone]}`} />
              <span className="flex-1">
                <span className="block text-xl leading-tight font-bold">
                  {b.name}
                </span>
                {b.focus && (
                  <span className="block text-base text-[#4b5565]">
                    {b.focus}
                  </span>
                )}
              </span>
              <span className="text-lg text-[#4b5565]">{b.minutes} min</span>
            </span>
            {b.description && (
              <span className="border-t border-[#d9dde5] pt-2 text-base whitespace-pre-line">
                {b.description}
              </span>
            )}
            {b.goalie && (
              <span className="flex items-start gap-3 border-t border-[#d9dde5] pt-2">
                <span
                  className={`h-10 w-1.5 shrink-0 rounded-full ${GOALIE}`}
                />
                <GoalieHelmet className="mt-0.5 size-7 shrink-0 text-[#c96a12]" />
                <span>
                  <span className="block text-sm font-semibold tracking-wide text-[#c96a12] uppercase">
                    Goalies
                  </span>
                  <span className="block text-xl leading-tight font-bold">
                    {b.goalie.name}
                  </span>
                  {b.goalie.description && (
                    <span className="block text-base whitespace-pre-line">
                      {b.goalie.description}
                    </span>
                  )}
                </span>
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="sticky bottom-0 border-t border-[#d9dde5] bg-[#f7f8fa] p-4">
        <div className="mx-auto max-w-md">
          <button
            type="button"
            onClick={() => dispatch({ type: started ? "show" : "start" })}
            className="w-full rounded-2xl bg-[#376fc2] py-5 text-2xl font-bold text-white"
          >
            {s.done
              ? "Practice finished"
              : started
                ? "Back to the clock"
                : "Start practice"}
          </button>
        </div>
      </div>
    </div>
  );
}
