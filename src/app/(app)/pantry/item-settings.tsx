"use client";

import { Settings2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";

export type Settings = {
  staple: boolean;
  perishable: boolean;
  priceName: string;
};
export type Price = { store: string; price: number; on: string };

const money = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
});

/** The gear in a tile's corner: the things you set once per item. */
export function ItemSettings({
  id,
  name,
  initial,
  prices,
  onSave,
  onArchive,
}: {
  id: string;
  name: string;
  initial: Settings;
  prices: Record<string, Price>;
  onSave: (settings: Settings) => void;
  onArchive: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(initial);
  const match = prices[draft.priceName.trim()];

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (next) setDraft(initial);
        setOpen(next);
      }}
    >
      <SheetTrigger asChild>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="absolute top-1.5 right-1.5 size-8 rounded-full bg-background/90"
          aria-label={`Settings for ${name}`}
        >
          <Settings2 />
        </Button>
      </SheetTrigger>
      <SheetContent className="gap-0">
        <SheetHeader>
          <SheetTitle>{name}</SheetTitle>
          <SheetDescription>Settings for this item.</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-5 px-4">
          <div className="flex items-start justify-between gap-4">
            <Label
              htmlFor={`staple-${id}`}
              className="flex flex-col items-start gap-1 text-left"
            >
              Always keep in stock
              <span className="text-sm font-normal text-muted-foreground">
                On: goes on the shopping list by itself when we run out. Off:
                only when someone adds it, like for one week&rsquo;s recipes.
              </span>
            </Label>
            <Switch
              id={`staple-${id}`}
              checked={draft.staple}
              onCheckedChange={(staple) => setDraft({ ...draft, staple })}
            />
          </div>
          <div className="flex items-start justify-between gap-4">
            <Label
              htmlFor={`perish-${id}`}
              className="flex flex-col items-start gap-1 text-left"
            >
              Goes off quickly
              <span className="text-sm font-normal text-muted-foreground">
                Shows on the use-it-up list.
              </span>
            </Label>
            <Switch
              id={`perish-${id}`}
              checked={draft.perishable}
              onCheckedChange={(perishable) =>
                setDraft({ ...draft, perishable })
              }
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`price-${id}`}>Price book / Costco item</Label>
            <Input
              id={`price-${id}`}
              list="price-book-names"
              value={draft.priceName}
              maxLength={160}
              placeholder="Start typing a price book name"
              onChange={(e) =>
                setDraft({ ...draft, priceName: e.target.value })
              }
            />
            <p className="text-sm text-muted-foreground">
              {match
                ? `Last seen ${money.format(match.price)} at ${match.store}, ${match.on}.`
                : draft.priceName.trim()
                  ? "Not in the price book yet."
                  : "Ties this item to what it costs."}
            </p>
          </div>
          <div className="flex flex-col items-start gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                onArchive();
                setOpen(false);
              }}
            >
              Archive this item
            </Button>
            <p className="text-sm text-muted-foreground">
              Hides it and takes it off the shopping list, without deleting it.
              Bring it back from &ldquo;Archived&rdquo; under the grid.
            </p>
          </div>
          <Link
            href={`/pantry/item/${id}`}
            className="text-sm font-medium text-primary"
          >
            Rename, notes, or delete
          </Link>
        </div>
        <SheetFooter>
          <Button
            type="button"
            onClick={() => {
              onSave({ ...draft, priceName: draft.priceName.trim() });
              setOpen(false);
            }}
          >
            Save
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
