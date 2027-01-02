"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import { MealsHeader, Page } from "@/components/meals-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDay } from "@/lib/dates";
import { useDeviceMe } from "@/lib/device-me";
import { buildMealList, matchPantry, type MealLine } from "@/lib/grocery/list";
import { applyAll, type Change, type Snapshot } from "@/lib/grocery/offline";
import { money, priceFinder } from "@/lib/prices/price";
import {
  clearList,
  enqueue,
  fetchList,
  queue,
  savedList,
  saveList,
  sendQueue,
} from "@/lib/grocery/sync";
import { createClient } from "@/lib/supabase/client";

type State = {
  userId: string;
  list: Snapshot;
  waiting: number;
};

// TODO (UX): plain working starter.
export function GroceryList() {
  const [state, setState] = useState<State | null>(null);
  const [problem, setProblem] = useState("");
  const [online, setOnline] = useState(true);
  // Whether a fresh copy has arrived since this screen opened or reconnected.
  const [fresh, setFresh] = useState(false);
  const syncing = useRef(false);
  const again = useRef(false);

  /** What's on the device, with unsent changes applied. */
  const showSaved = useCallback(() => {
    const saved = savedList();
    if (!saved) return false;
    const pending = queue(saved.userId);
    setState({
      userId: saved.userId,
      list: applyAll(saved.list, pending),
      waiting: pending.length,
    });
    return true;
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
      console.error("grocery sync failed", error);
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
    // Reading device storage has to wait for the browser, after the first render.
    queueMicrotask(() => {
      showSaved();
      connection();
    });
    window.addEventListener("online", connection);
    window.addEventListener("offline", connection);
    document.addEventListener("visibilitychange", visible);
    // Another parent may be shopping too, and a flaky signal needs retries.
    const timer = window.setInterval(visible, 30_000);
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
            : "No list saved on this device yet. Open it once with a connection."}
        </p>
      </Shell>
    );
  }

  const { list, waiting } = state;
  const canEdit = list.canEdit;
  const lines = buildMealList(list.meals, list.checks, list.pantry);
  const toBuy = lines.filter((l) => !l.checked && !l.skipped);
  const got = lines.filter((l) => l.checked && !l.cleared);
  const skipped = lines.filter((l) => l.skipped);
  const priceOf = priceFinder(list.prices ?? [], list.links ?? []);
  const items = [...list.items].sort(
    (a, b) => Number(a.checked) - Number(b.checked),
  );
  const boughtItems = items.filter((i) => i.checked);

  const meal = (line: MealLine, status: "got" | "skip" | null) =>
    change({
      type: "meal",
      key: line.key,
      status,
      dates: line.dates,
      pantryId: line.pantry?.id ?? null,
    });

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    if (!name) return;
    change({
      type: "add",
      id: crypto.randomUUID(),
      name,
      quantity: String(data.get("quantity") ?? "").trim() || null,
      pantryId: matchPantry(list.pantry, name)?.id ?? null,
    });
    form.reset();
  }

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
              : "Showing the saved list."}{" "}
        {problem}
      </p>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Added to the list</h2>
        {items.length === 0 && (
          <p className="text-sm text-muted-foreground">Nothing added.</p>
        )}
        <ul className="flex flex-col divide-y">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-3 py-2">
              <label className="flex flex-1 items-center gap-3">
                <input
                  type="checkbox"
                  className="size-6"
                  checked={item.checked}
                  disabled={!canEdit}
                  onChange={(e) =>
                    change({
                      type: "tick",
                      id: item.id,
                      checked: e.target.checked,
                    })
                  }
                />
                <span className={item.checked ? "line-through" : ""}>
                  {item.name}
                  {item.quantity && (
                    <span className="text-muted-foreground">
                      {" "}
                      · {item.quantity}
                    </span>
                  )}
                  <Price last={priceOf(item.name)} />
                </span>
              </label>
              {canEdit && (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Remove ${item.name}`}
                  onClick={() => change({ type: "remove", id: item.id })}
                >
                  ✕
                </Button>
              )}
            </li>
          ))}
        </ul>
        {canEdit && (
          <form onSubmit={add} className="grid grid-cols-[1fr_6rem_auto] gap-2">
            <Input
              name="name"
              aria-label="Item"
              placeholder="Add an item"
              maxLength={160}
              required
            />
            <Input
              name="quantity"
              aria-label="Quantity"
              placeholder="Qty"
              maxLength={60}
            />
            <Button type="submit">Add</Button>
          </form>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">For the meal plan (next 14 days)</h2>
        {toBuy.length === 0 && (
          <p className="text-sm text-muted-foreground">Nothing left to get.</p>
        )}
        <ul className="flex flex-col divide-y">
          {[...toBuy, ...got].map((line) => (
            <li key={line.key} className="flex items-start gap-3 py-2">
              <label className="flex flex-1 items-start gap-3">
                <input
                  type="checkbox"
                  className="mt-0.5 size-6"
                  checked={line.checked}
                  disabled={!canEdit}
                  onChange={(e) => meal(line, e.target.checked ? "got" : null)}
                />
                <span className="flex flex-col">
                  <span className={line.checked ? "line-through" : ""}>
                    {line.name}
                    {line.optional && " (optional)"}
                  </span>
                  <Price last={priceOf(line.name)} />
                  <span className="text-xs text-muted-foreground">
                    {line.uses
                      .map((u) =>
                        [u.quantity, `${u.recipe}, ${formatDay(u.date)}`]
                          .filter(Boolean)
                          .join(" for "),
                      )
                      .join("; ")}
                    {line.pantry &&
                      !line.checked &&
                      ` · pantry: ${line.pantry.status === "ok" ? "have some" : line.pantry.status}`}
                  </span>
                </span>
              </label>
              {canEdit && !line.checked && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => meal(line, "skip")}
                >
                  Have it
                </Button>
              )}
            </li>
          ))}
        </ul>
        {skipped.length > 0 && (
          <details className="text-sm">
            <summary>Already have ({skipped.length})</summary>
            <ul>
              {skipped.map((line) => (
                <li key={line.key} className="flex items-center gap-2">
                  <span className="flex-1">{line.name}</span>
                  {canEdit && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => meal(line, null)}
                    >
                      Put back
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      {canEdit && boughtItems.length + got.length > 0 && (
        <Button
          variant="outline"
          onClick={() =>
            change({
              type: "clear",
              itemIds: boughtItems.map((i) => i.id),
              mealKeys: got.map((l) => l.key),
            })
          }
        >
          Clear bought
        </Button>
      )}
    </Shell>
  );
}

/** Last known price, with whether it went up or down since the time before. */
function Price({ last }: { last: ReturnType<ReturnType<typeof priceFinder>> }) {
  if (!last) return null;
  return (
    <span className="block text-xs text-muted-foreground">
      {money(last.price)} at {last.store}
      {last.change > 0 && ` ▲ ${money(last.change)}`}
      {last.change < 0 && ` ▼ ${money(-last.change)}`}
      {last.onSale && " · sale"}
    </span>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const me = useDeviceMe();
  return (
    <Page>
      {/* The Meals tabs on a bigger screen; just the title on a phone, where
          the list needs the room. Drawn on the device only: the header shows
          today's date, and this page is saved ahead of time. */}
      {me && (
        <div className="hidden flex-col gap-6 md:flex">
          <MealsHeader active="grocery" role={me.role} />
        </div>
      )}
      <h1 className={`text-2xl font-semibold ${me ? "md:sr-only" : ""}`}>
        Grocery list
      </h1>
      <div className="flex flex-col gap-5">{children}</div>
    </Page>
  );
}
