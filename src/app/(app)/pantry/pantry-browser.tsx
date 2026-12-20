"use client";

import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { Search, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { startTransition, useOptimistic, useRef, useState } from "react";

import {
  moveItem,
  savePhoto,
  setOnList,
  saveSettings,
  setArchived,
  setQuantity,
  setStatus,
} from "@/app/(app)/pantry/actions";
import {
  ItemSettings,
  type Price,
  type Settings,
} from "@/app/(app)/pantry/item-settings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { guessEmoji } from "@/lib/pantry/emoji";
import { matchesSearch } from "@/lib/pantry/search";
import { shrinkPhoto } from "@/lib/photos/shrink";

type Item = {
  id: string;
  name: string;
  quantity: string | null;
  status: string;
  staple: boolean;
  archived: boolean;
  perishable: boolean;
  price_name: string | null;
  photoUrl: string | null;
  grocery_items: { id: string; checked: boolean }[];
};
type Place = { id: string; label: string; icon: string; items: Item[] };
type Shown = Omit<Item, "grocery_items"> & { listed: boolean };
type ShownPlace = Omit<Place, "items"> & { items: Shown[] };

type Op =
  | { t: "status"; id: string; status: "ok" | "out" }
  | { t: "list"; id: string; on: boolean }
  | { t: "qty"; id: string; quantity: string }
  | { t: "archive"; id: string; archived: boolean }
  | { t: "settings"; id: string; settings: Settings }
  | { t: "move"; id: string; to: string };

function apply(state: ShownPlace[], op: Op): ShownPlace[] {
  if (op.t === "move") {
    const item = state.flatMap((p) => p.items).find((i) => i.id === op.id);
    if (!item) return state;
    return state.map((p) => ({
      ...p,
      items:
        p.id === op.to
          ? [...p.items.filter((i) => i.id !== op.id), item].sort((a, b) =>
              a.name.localeCompare(b.name),
            )
          : p.items.filter((i) => i.id !== op.id),
    }));
  }
  return state.map((p) => ({
    ...p,
    items: p.items.map((i) => {
      if (i.id !== op.id) return i;
      if (op.t === "status") {
        // Out puts a staple on the list, back in stock takes it off again.
        return {
          ...i,
          status: op.status,
          listed: op.status === "out" ? i.staple : false,
        };
      }
      if (op.t === "list") return { ...i, listed: op.on };
      if (op.t === "archive") {
        return {
          ...i,
          archived: op.archived,
          listed: op.archived ? false : i.listed,
        };
      }
      if (op.t === "settings") {
        return {
          ...i,
          staple: op.settings.staple,
          perishable: op.settings.perishable,
          price_name: op.settings.priceName || null,
        };
      }
      return { ...i, quantity: op.quantity.trim() || null };
    }),
  }));
}

// Only staples count as "needed"; the rest are just not in the house.
const needs = (i: Shown) => i.staple && !i.archived && i.status !== "ok";
const restock = (p: ShownPlace) => p.items.filter(needs).length;

// TODO (UX): plain working starter, made for tapping at the fridge.
// Every control is on the tile: the switch (do we have it), the cart (put it
// on the shopping list), how many, and the picture (tap it to add a photo).
// Press and hold a tile, then drop it on another place to move it.
export function PantryBrowser({
  places,
  initial,
  isParent,
  prices,
}: {
  places: Place[];
  initial: string;
  isParent: boolean;
  prices: Record<string, Price>;
}) {
  const [place, setPlace] = useState(initial);
  const [needOnly, setNeedOnly] = useState(false);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<{ text: string; bad?: boolean }>();
  const [saving, setSaving] = useState<string | null>(null);
  const [dragging, setDragging] = useState<Shown | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const photoFor = useRef<string | null>(null);
  const droppedAt = useRef(0);

  const [shown, change] = useOptimistic(
    places.map<ShownPlace>((p) => ({
      ...p,
      items: p.items.map(({ grocery_items, ...i }) => ({
        ...i,
        listed: grocery_items.some((g) => !g.checked),
      })),
    })),
    apply,
  );

  // A short press-and-hold starts a drag on a touch screen, so scrolling and
  // taps still work; a mouse drags after moving a few pixels.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 8 },
    }),
  );

  function save(op: Op, run: () => Promise<unknown>) {
    setMessage(undefined);
    startTransition(async () => {
      change(op);
      try {
        await run();
      } catch {
        setMessage({
          text: "That didn't save. Check the connection and try again.",
          bad: true,
        });
      }
    });
  }

  async function picked(file: File | undefined) {
    const id = photoFor.current;
    if (!file || !id) return;
    setMessage(undefined);
    setSaving(id);
    try {
      const data = new FormData();
      data.set("id", id);
      data.set("photo", await shrinkPhoto(file, 640, 0.8));
      const result = await savePhoto(data);
      if (!result.ok) setMessage({ text: result.message ?? "", bad: true });
    } catch {
      setMessage({
        text: "That photo couldn't be read. Try another one.",
        bad: true,
      });
    }
    setSaving(null);
    if (fileInput.current) fileInput.current.value = "";
  }

  function onDragEnd(e: DragEndEvent) {
    setDragging(null);
    droppedAt.current = Date.now();
    const to = String(e.over?.id ?? "").replace("place:", "");
    const id = String(e.active.id);
    const from = shown.find((p) => p.items.some((i) => i.id === id));
    const target = shown.find((p) => p.id === to);
    if (!from || !target || from.id === target.id) return;
    const item = from.items.find((i) => i.id === id)!;
    save({ t: "move", id, to }, async () => {
      await moveItem(id, to);
    });
    setMessage({ text: `Moved ${item.name} to ${target.label}.` });
  }

  const renderTile = (item: Shown) => (
    <Tile
      key={item.id}
      item={item}
      isParent={isParent}
      saving={saving === item.id}
      droppedAt={droppedAt}
      onPhoto={() => {
        photoFor.current = item.id;
        fileInput.current?.click();
      }}
      onHave={(have) =>
        save(
          {
            t: "status",
            id: item.id,
            status: have ? "ok" : "out",
          },
          () => setStatus(item.id, have ? "ok" : "out"),
        )
      }
      onList={(on) =>
        save({ t: "list", id: item.id, on }, () => setOnList(item.id, on))
      }
      prices={prices}
      onArchive={() =>
        save({ t: "archive", id: item.id, archived: true }, () =>
          setArchived(item.id, true),
        )
      }
      onSettings={(settings) =>
        save({ t: "settings", id: item.id, settings }, () =>
          saveSettings(item.id, settings),
        )
      }
      onQuantity={(quantity) =>
        save({ t: "qty", id: item.id, quantity }, () =>
          setQuantity(item.id, quantity),
        )
      }
    />
  );

  const searching = query.trim() !== "";
  const found = searching
    ? shown
        .map((p) => ({
          ...p,
          items: p.items.filter(
            (i) => (isParent || !i.archived) && matchesSearch(i.name, query),
          ),
        }))
        .filter((p) => p.items.length > 0)
    : [];

  return (
    <DndContext
      sensors={sensors}
      onDragStart={(e: DragStartEvent) =>
        setDragging(
          shown.flatMap((p) => p.items).find((i) => i.id === e.active.id) ??
            null,
        )
      }
      onDragEnd={onDragEnd}
      onDragCancel={() => setDragging(null)}
    >
      <Tabs
        value={place}
        onValueChange={(id) => {
          setQuery("");
          setPlace(id);
          // Remember the place on reload without navigating.
          window.history.replaceState(null, "", `/pantry?place=${id}`);
        }}
        className="gap-5"
      >
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setQuery("")}
            placeholder="Search everywhere (vanilla, ketchup…)"
            aria-label="Search the whole pantry"
            className="h-11 bg-card pl-9 text-base"
          />
        </div>

        <TabsList className="h-auto! w-full flex-wrap justify-start gap-2 bg-transparent p-0">
          {shown.map((p) => (
            <PlaceChip key={p.id} place={p} n={restock(p)} />
          ))}
        </TabsList>

        {isParent && (
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            className="hidden"
            aria-label="Photo of the item"
            onChange={(e) => picked(e.target.files?.[0])}
          />
        )}

        {searching && (
          <div className="flex flex-col gap-4">
            {message && (
              <p
                role={message.bad ? "alert" : "status"}
                className={`text-sm ${message.bad ? "text-destructive" : "text-muted-foreground"}`}
              >
                {message.text}
              </p>
            )}
            {found.length === 0 && (
              <p className="text-muted-foreground">
                Nothing called &ldquo;{query.trim()}&rdquo; anywhere.
              </p>
            )}
            {found.map((p) => {
              const live = p.items.filter((i) => !i.archived);
              const archived = p.items.filter((i) => i.archived);
              return (
                <section key={p.id} className="flex flex-col gap-3">
                  <h2 className="text-xl font-bold">{p.label}</h2>
                  {live.length > 0 && (
                    <ul className="grid grid-cols-3 gap-3 md:grid-cols-4 lg:grid-cols-6">
                      {live.map(renderTile)}
                    </ul>
                  )}
                  {archived.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-lg border bg-card px-3 py-2"
                    >
                      <span>{item.name} (archived)</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          save(
                            { t: "archive", id: item.id, archived: false },
                            () => setArchived(item.id, false),
                          )
                        }
                      >
                        Bring back
                      </Button>
                    </div>
                  ))}
                </section>
              );
            })}
          </div>
        )}

        {(searching ? [] : shown).map((p) => {
          const live = p.items.filter((i) => !i.archived);
          const archived = p.items.filter((i) => i.archived);
          const low = live.filter((i) => i.staple && i.status === "low").length;
          const out = live.filter((i) => i.staple && i.status === "out").length;
          const items = needOnly ? live.filter(needs) : live;
          return (
            <TabsContent
              key={p.id}
              value={p.id}
              className="flex flex-col gap-4"
            >
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-xl font-bold">{p.label}</h2>
                {out > 0 && (
                  <Badge className="bg-bad-bg text-bad">{out} need</Badge>
                )}
                {low > 0 && (
                  <Badge className="bg-warn-bg text-warn">{low} low</Badge>
                )}
                <p className="text-sm text-muted-foreground">
                  {live.length} item{live.length === 1 ? "" : "s"}
                </p>
                <Button
                  variant={needOnly ? "default" : "secondary"}
                  size="sm"
                  className="ml-auto"
                  aria-pressed={needOnly}
                  onClick={() => setNeedOnly((v) => !v)}
                >
                  Only what we need
                </Button>
              </div>

              {message && (
                <p
                  role={message.bad ? "alert" : "status"}
                  className={`text-sm ${message.bad ? "text-destructive" : "text-muted-foreground"}`}
                >
                  {message.text}
                </p>
              )}

              {items.length === 0 ? (
                <p className="text-muted-foreground">
                  {needOnly
                    ? "Nothing needed here."
                    : "Nothing stored here yet."}
                </p>
              ) : (
                <ul className="grid grid-cols-3 gap-3 md:grid-cols-4 lg:grid-cols-6">
                  {items.map(renderTile)}
                </ul>
              )}

              {isParent && archived.length > 0 && (
                <details>
                  <summary className="cursor-pointer text-sm font-medium text-muted-foreground">
                    Archived ({archived.length})
                  </summary>
                  <ul className="flex flex-col gap-2 pt-3">
                    {archived.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-lg border bg-card px-3 py-2"
                      >
                        <span>{item.name}</span>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            save(
                              { t: "archive", id: item.id, archived: false },
                              () => setArchived(item.id, false),
                            )
                          }
                        >
                          Bring back
                        </Button>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </TabsContent>
          );
        })}
      </Tabs>

      <datalist id="price-book-names">
        {Object.keys(prices).map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>

      <DragOverlay>
        {dragging && (
          <div className="flex size-28 items-center justify-center overflow-hidden rounded-xl border bg-card text-5xl shadow-lg">
            {dragging.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={dragging.photoUrl}
                alt=""
                className="size-full object-cover"
              />
            ) : (
              guessEmoji(dragging.name)
            )}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

/** A place chip, and a drop target for moving items there. */
function PlaceChip({ place, n }: { place: ShownPlace; n: number }) {
  const { setNodeRef, isOver } = useDroppable({ id: `place:${place.id}` });
  return (
    <div ref={setNodeRef} className="rounded-full">
      <TabsTrigger
        value={place.id}
        className={`h-auto flex-none gap-2 rounded-full border bg-card px-4 py-2.5 text-base data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-none ${
          isOver ? "scale-110 border-primary ring-4 ring-primary/40" : ""
        }`}
      >
        {place.label}
        {n > 0 && (
          <span
            className="rounded-full bg-warn-bg px-1.5 text-xs font-semibold text-warn"
            title={`${n} to restock`}
          >
            {n}
            <span className="sr-only"> to restock</span>
          </span>
        )}
      </TabsTrigger>
    </div>
  );
}

function Tile({
  item,
  isParent,
  saving,
  droppedAt,
  onPhoto,
  onHave,
  onList,
  onQuantity,
  prices,
  onSettings,
  onArchive,
}: {
  item: Shown;
  isParent: boolean;
  saving: boolean;
  droppedAt: React.RefObject<number>;
  onPhoto: () => void;
  onHave: (have: boolean) => void;
  onList: (on: boolean) => void;
  onQuantity: (quantity: string) => void;
  prices: Record<string, Price>;
  onSettings: (settings: Settings) => void;
  onArchive: () => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: item.id,
    disabled: !isParent,
  });
  // Out of a staple is a NEED; out of anything else is just "not in the house".
  const out = item.status === "out";
  const need = out && item.staple;
  const low = item.status === "low" && item.staple;
  const picture = item.photoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={item.photoUrl} alt="" className="size-full object-cover" />
  ) : (
    <span aria-hidden className="text-6xl">
      {guessEmoji(item.name)}
    </span>
  );

  return (
    <li
      className={`relative aspect-square overflow-hidden rounded-xl border bg-card ${
        need ? "ring-2 ring-destructive" : low ? "ring-2 ring-warn" : ""
      } ${isDragging ? "opacity-40" : ""}`}
    >
      {/* The picture: tap for a photo, press and hold to drag. */}
      <button
        type="button"
        ref={setNodeRef}
        {...listeners}
        {...attributes}
        disabled={!isParent}
        onClick={() => {
          if (Date.now() - droppedAt.current > 400) onPhoto();
        }}
        aria-label={`Photo of ${item.name}. Tap to add or change it.`}
        className={`absolute inset-0 flex [touch-action:manipulation] items-center justify-center bg-muted ${
          item.photoUrl ? "" : "pb-16"
        } ${out ? "opacity-50" : ""}`}
      >
        {picture}
      </button>

      {(need || low) && (
        <span
          className={`pointer-events-none absolute top-12 left-2 rounded-full px-2 py-0.5 text-[10px] font-bold text-white ${
            need ? "bg-bad" : "bg-warn"
          }`}
        >
          {need ? "NEED" : "LOW"}
        </span>
      )}

      {saving && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-background/70 text-sm">
          Saving…
        </span>
      )}

      {isParent && (
        <div className="absolute top-1.5 left-1.5 flex items-center gap-1.5 rounded-full bg-background/90 px-2 py-1.5">
          <Switch
            checked={!out}
            onCheckedChange={onHave}
            aria-label={`We have ${item.name}`}
          />
        </div>
      )}

      {isParent && (
        <ItemSettings
          id={item.id}
          name={item.name}
          initial={{
            staple: item.staple,
            perishable: item.perishable,
            priceName: item.price_name ?? "",
          }}
          prices={prices}
          onSave={onSettings}
          onArchive={onArchive}
        />
      )}

      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 bg-background/90 px-2 pt-1.5 pb-2 text-center backdrop-blur-sm">
        {isParent ? (
          <Link
            href={`/pantry/item/${item.id}`}
            className="line-clamp-2 text-sm leading-tight font-semibold"
          >
            {item.name}
          </Link>
        ) : (
          <p className="line-clamp-2 text-sm leading-tight font-semibold">
            {item.name}
          </p>
        )}
        {isParent ? (
          <div className="flex items-center gap-1">
            <Input
              // A new key when the saved value changes, so a move or a
              // refresh shows the saved quantity.
              key={item.quantity ?? ""}
              defaultValue={item.quantity ?? ""}
              maxLength={60}
              placeholder="How many"
              aria-label={`How many ${item.name}`}
              className="h-8 min-w-0 flex-1 px-2 text-center text-xs"
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              onBlur={(e) => {
                if (e.target.value.trim() !== (item.quantity ?? "")) {
                  onQuantity(e.target.value);
                }
              }}
            />
            <Button
              type="button"
              size="icon"
              variant={item.listed ? "default" : "outline"}
              className="size-8 shrink-0"
              aria-pressed={item.listed}
              aria-label={
                item.listed
                  ? `${item.name} is on the shopping list. Tap to take it off.`
                  : `Add ${item.name} to the shopping list`
              }
              onClick={() => onList(!item.listed)}
            >
              <ShoppingCart />
            </Button>
          </div>
        ) : (
          item.quantity && (
            <p className="truncate text-xs text-muted-foreground">
              {item.quantity}
            </p>
          )
        )}
      </div>
    </li>
  );
}
