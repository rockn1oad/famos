/**
 * The on-ice clock: which drill is on, how long is left, and whether the
 * practice will finish on time. Pure, so it can be tested.
 */

export type RunnerState = {
  view: "plan" | "block";
  cur: number;
  /** Seconds left in this drill. */
  remaining: number;
  /** Seconds the clock has run in this drill. */
  run: number;
  /** Seconds actually spent on the drills before this one. */
  before: number;
  running: boolean;
  done: boolean;
};

export type RunnerAction =
  | { type: "start" }
  | { type: "open"; index: number }
  | { type: "back" }
  | { type: "show" }
  | { type: "toggle" }
  | { type: "tick" }
  | { type: "adjust"; seconds: number }
  | { type: "next" };

export function initialRunner(mins: number[]): RunnerState {
  return open(mins, 0, false);
}

function plannedBefore(mins: number[], index: number) {
  return mins.slice(0, index).reduce((sum, m) => sum + m, 0) * 60;
}

function open(mins: number[], index: number, running: boolean): RunnerState {
  return {
    view: "plan",
    cur: index,
    remaining: (mins[index] ?? 0) * 60,
    run: 0,
    before: plannedBefore(mins, index),
    running,
    done: false,
  };
}

export function reduceRunner(
  state: RunnerState,
  action: RunnerAction,
  mins: number[],
): RunnerState {
  switch (action.type) {
    case "start":
      return { ...open(mins, 0, true), view: "block" };
    case "open":
      return { ...open(mins, action.index, false), view: "block" };
    case "back":
      return { ...state, view: "plan" };
    case "show":
      return { ...state, view: "block" };
    case "toggle":
      if (state.done) return state;
      return { ...state, running: state.remaining > 0 && !state.running };
    case "tick": {
      if (!state.running) return state;
      const remaining = Math.max(0, state.remaining - 1);
      return {
        ...state,
        remaining,
        run: state.run + 1,
        running: remaining > 0,
      };
    }
    case "adjust":
      return {
        ...state,
        remaining: Math.max(0, state.remaining + action.seconds),
      };
    case "next": {
      const n = state.cur + 1;
      if (n >= mins.length) {
        return { ...state, view: "plan", running: false, done: true };
      }
      return {
        ...open(mins, n, state.running),
        view: "block",
        before: state.before + state.run,
      };
    }
  }
}

/** Seconds into practice when it will end, at the current pace. */
export function projectedFinish(state: RunnerState, mins: number[]) {
  const later = mins.slice(state.cur + 1).reduce((sum, m) => sum + m, 0) * 60;
  return state.before + state.run + state.remaining + later;
}
