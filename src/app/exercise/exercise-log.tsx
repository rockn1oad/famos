"use client";

import Link from "next/link";
import {
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDay, today } from "@/lib/dates";
import {
  applyAll,
  BLOCKS,
  exercisesFor,
  minutesFor,
  streaks,
  targetFor,
  workoutsOn,
  type Change,
  type Exercise,
  type Snapshot,
} from "@/lib/exercise/rules";
import {
  clearList,
  enqueue,
  fetchList,
  queue,
  savedList,
  saveList,
  sendQueue,
} from "@/lib/exercise/sync";
import { createClient } from "@/lib/supabase/client";

type State = { userId: string; list: Snapshot; waiting: number };

const USUAL = 6;

// TODO (UX): plain working starter.
export function ExerciseLog() {
  const [state, setState] = useState<State | null>(null);
  const [problem, setProblem] = useState("");
  const [online, setOnline] = useState(true);
  const [fresh, setFresh] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const syncing = useRef(false);
  const again = useRef(false);

  /** What's on the device, with unsent changes applied. */
  const showSaved = useCallback(() => {
    const saved = savedList();
    if (!saved) return;
    const pending = queue(saved.userId);
    setState({
      userId: saved.userId,
      list: applyAll(saved.list, pending),
      waiting: pending.length,
    });
  }, []);

  /** Send what's waiting, then fetch a fresh copy. */
  const sync = useCallback(async () => {
    if (syncing.current) {
      again.current = true;
      return;
    }
    syncing.current = true;
    try {
      do {
        again.current = false;
        if (!navigator.onLine) break;
        const { data, error } = await createClient().auth.getSession();
        const userId = data.session?.user.id;
        if (!userId) {
          if (error) break; // couldn't refresh; try again later
          clearList();
          // A full load on purpose: the saved page has no router state to keep.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.assign("/login");
          return;
        }
        if (savedList() && savedList()!.userId !== userId) clearList();
        const refused = await sendQueue(userId);
        saveList(userId, await fetchList(userId));
        setFresh(true);
        setProblem(
          refused
            ? `${refused} change(s) couldn't be saved and were undone.`
            : "",
        );
        showSaved();
      } while (again.current);
    } catch (error) {
      console.error("exercise sync failed", error);
      setFresh(false);
      setProblem("Couldn't reach the server. Your changes are kept here.");
      showSaved();
    } finally {
      syncing.current = false;
    }
  }, [showSaved]);

  useEffect(() => {
    const connection = () => {
      setOnline(navigator.onLine);
      if (!navigator.onLine) setFresh(false);
      if (navigator.onLine) void sync();
    };
    const visible = () =>
      document.visibilityState === "visible" && connection();
    queueMicrotask(() => {
      showSaved();
      connection();
    });
    window.addEventListener("online", connection);
    window.addEventListener("offline", connection);
    document.addEventListener("visibilitychange", visible);
    const timer = window.setInterval(visible, 60_000);
    return () => {
      window.removeEventListener("online", connection);
      window.removeEventListener("offline", connection);
      document.removeEventListener("visibilitychange", visible);
      window.clearInterval(timer);
    };
  }, [showSaved, sync]);

  function change(next: Change) {
    if (!state) return;
    enqueue(state.userId, next);
    showSaved();
    void sync();
  }

  if (!state) {
    return (
      <Shell>
        <p className="text-muted-foreground">
          {online
            ? "Loading…"
            : "Nothing saved on this device yet. Open this once with a connection."}
        </p>
      </Shell>
    );
  }

  const { list, waiting, userId } = state;
  const person =
    list.people.find((p) => p.id === chosen)?.id ??
    list.people[0]?.id ??
    userId;

  return (
    <Shell>
      <p aria-live="polite" className="text-sm text-muted-foreground">
        {!online && "Offline. "}
        {waiting > 0
          ? `${waiting} change${waiting === 1 ? "" : "s"} waiting to send.`
          : fresh
            ? "Up to date."
            : online && !problem
              ? "Updating…"
              : "Showing the saved copy."}{" "}
        {problem}
      </p>
      {list.isParent && (
        <>
          <Link href="/exercise/library" className="underline">
            Exercises and screen time
          </Link>
          <Link href="/exercise/workouts" className="underline">
            Workouts and weekly plan
          </Link>
          <label className="flex items-center gap-2">
            Who
            <select
              value={person}
              onChange={(e) => setChosen(e.target.value)}
              className="h-9 flex-1 rounded-md border bg-background px-2"
            >
              {list.people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      <Person key={person} list={list} person={person} change={change} />
    </Shell>
  );
}

function Person({
  list,
  person,
  change,
}: {
  list: Snapshot;
  person: string;
  change: (next: Change) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const now = today();
  const mine = exercisesFor(list, person);
  const logs = list.logs.filter((l) => l.profile_id === person);
  const screen = list.screen.find((s) => s.profile_id === person);
  const streak = streaks(
    logs.map((l) => l.log_date),
    now,
  );
  const names = new Map(list.exercises.map((e) => [e.id, e]));
  const todays = logs.filter((l) => l.log_date === now);

  const counts = new Map<string, number>();
  for (const l of logs.slice(0, 60)) {
    counts.set(l.exercise_id, (counts.get(l.exercise_id) ?? 0) + 1);
  }
  const usual = [...counts]
    .sort((a, b) => b[1] - a[1])
    .flatMap(([id]) => mine.filter((e) => e.id === id))
    .slice(0, USUAL);

  const q = query.trim().toLowerCase();
  const groups = q
    ? [
        {
          key: "search",
          label: "Matches",
          icon: "🔎",
          items: mine.filter((e) =>
            `${e.name} ${e.description}`.toLowerCase().includes(q),
          ),
        },
      ]
    : [
        ...list.categories.map((c) => ({
          ...c,
          items: mine.filter((e) => e.categories.includes(c.key)),
        })),
        {
          key: "other",
          label: "Everything else",
          icon: "✨",
          items: mine.filter(
            (e) => !list.categories.some((c) => e.categories.includes(c.key)),
          ),
        },
      ].filter((g) => g.items.length);

  const log = (e: Exercise, amount: number, workout?: string) =>
    change({
      type: "log",
      id: crypto.randomUUID(),
      person,
      exercise: e.id,
      amount,
      date: today(),
      at: new Date().toISOString(),
      workout,
    });

  const row = (e: Exercise, where: string) => (
    <ExerciseRow
      key={`${where}-${e.id}`}
      exercise={e}
      target={targetFor(list, person, e)}
      minutes={minutesFor(list, person, e)}
      onLog={(amount) => log(e, amount)}
    />
  );

  return (
    <>
      <dl className="grid grid-cols-3 gap-2 text-center">
        {[
          ["Screen minutes", screen?.minutes ?? 0],
          ["Day streak", streak.current],
          ["Best streak", Math.max(streak.best, screen?.best_streak ?? 0)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-md border p-2">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      {workoutsOn(list, person, now).map((w) => (
        <section key={w.id}>
          <h2 className="font-semibold">
            {w.icon} {w.name} · {w.steps.filter((s) => s.done).length} of{" "}
            {w.steps.length}
          </h2>
          {w.partners.length > 0 && (
            <p className="text-sm">
              Together with {w.partners.map((p) => p.name).join(", ")}: one tick
              counts for everyone.
            </p>
          )}
          {w.notes && (
            <p className="text-sm text-muted-foreground">{w.notes}</p>
          )}
          <ul className="divide-y">
            {w.steps.map((s, i) => (
              <Fragment key={s.id}>
                {s.block && s.block !== w.steps[i - 1]?.block && (
                  <li className="pt-2 text-sm font-medium">
                    {(s.block === "specialty" && w.specialty_label) ||
                      BLOCKS[s.block]}
                  </li>
                )}
                <ExerciseRow
                  exercise={s.exercise}
                  target={s.target ?? targetFor(list, person, s.exercise)}
                  minutes={minutesFor(list, person, s.exercise)}
                  note={s.detail}
                  done={s.done}
                  onLog={(amount) => log(s.exercise, amount, w.id)}
                />
              </Fragment>
            ))}
          </ul>
        </section>
      ))}

      {todays.length > 0 && (
        <section>
          <h2 className="font-semibold">Done today</h2>
          <ul className="divide-y">
            {todays.map((l) => (
              <li key={l.id} className="flex items-center gap-2 py-1">
                <span className="flex-1">
                  {names.get(l.exercise_id)?.name ?? "Archived exercise"}
                  <span className="text-muted-foreground">
                    {l.amount !== null && ` · ${l.amount}`} · +
                    {l.minutes_earned} min
                  </span>
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => change({ type: "undo", id: l.id })}
                >
                  Undo
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Input
        type="search"
        aria-label="Find an exercise"
        placeholder="Find an exercise"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {!q && usual.length > 0 && (
        <section>
          <h2 className="font-semibold">Your usual</h2>
          <ul className="divide-y">{usual.map((e) => row(e, "usual"))}</ul>
        </section>
      )}

      {groups.map((g) => (
        <section key={g.key}>
          <button
            type="button"
            className="w-full py-2 text-left font-semibold"
            aria-expanded={!!q || open === g.key}
            onClick={() => setOpen(open === g.key ? null : g.key)}
          >
            {g.icon} {g.label} ({g.items.length})
          </button>
          {(q || open === g.key) && (
            <ul className="divide-y">{g.items.map((e) => row(e, g.key))}</ul>
          )}
        </section>
      ))}

      {logs.length > todays.length && (
        <details>
          <summary>Earlier</summary>
          <ul className="text-sm">
            {logs
              .filter((l) => l.log_date !== now)
              .slice(0, 30)
              .map((l) => (
                <li key={l.id}>
                  {formatDay(l.log_date)} ·{" "}
                  {names.get(l.exercise_id)?.name ?? "Archived exercise"}
                  {l.amount !== null && ` · ${l.amount}`}
                </li>
              ))}
          </ul>
        </details>
      )}
    </>
  );
}

function ExerciseRow({
  exercise,
  target,
  minutes,
  note,
  done,
  onLog,
}: {
  exercise: Exercise;
  target: number;
  minutes: number;
  note?: string | null;
  done?: boolean;
  onLog: (amount: number) => void;
}) {
  const [open, setOpen] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = Number(new FormData(event.currentTarget).get("amount"));
    if (!(amount > 0)) return;
    onLog(amount);
    setOpen(false);
  }

  return (
    <li className="py-2">
      <button
        type="button"
        className="flex w-full items-center gap-2 text-left"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span aria-hidden>{exercise.icon}</span>
        <span className="flex-1">
          {done && "✓ "}
          {exercise.name}
          <span className="block text-xs text-muted-foreground">
            {note ?? exercise.unit_label} · goal {target} {exercise.track_type}
          </span>
        </span>
        <span className="text-sm tabular-nums">+{minutes} min</span>
      </button>
      {open && (
        <div className="flex flex-col gap-2 pt-2 text-sm">
          {exercise.description && <p>{exercise.description}</p>}
          {exercise.video_url && (
            <a
              href={exercise.video_url}
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              Watch how
            </a>
          )}
          <form onSubmit={submit} className="flex gap-2">
            <Input
              name="amount"
              type="number"
              step="any"
              min="0.01"
              max="100000"
              inputMode="decimal"
              defaultValue={target}
              aria-label={`How many ${exercise.track_type}`}
              required
            />
            <Button type="submit">I did it</Button>
          </form>
        </div>
      )}
    </li>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/" className="text-sm text-muted-foreground">
        ← Home
      </Link>
      <h1 className="text-2xl font-semibold">Exercise</h1>
      {children}
    </main>
  );
}
