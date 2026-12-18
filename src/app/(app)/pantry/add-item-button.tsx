"use client";

import { Plus } from "lucide-react";
import { useState } from "react";

import { ItemForm } from "@/app/(app)/pantry/item-form";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

/** "Add item" in the page header; the form opens in a side sheet. */
export function AddItemButton({
  locations,
  locationId,
}: {
  locations: { id: string; label: string }[];
  locationId: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button size="sm">
          <Plus /> Add item
        </Button>
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Add an item</SheetTitle>
          <SheetDescription>Pick where it lives.</SheetDescription>
        </SheetHeader>
        <div className="px-4">
          <ItemForm
            locations={locations}
            locationId={locationId}
            onAdded={() => setOpen(false)}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}
