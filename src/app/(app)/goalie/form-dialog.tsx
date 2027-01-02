"use client";

import { createContext, useCallback, useContext, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const CloseContext = createContext<(() => void) | null>(null);

/** Closes the dialog this form sits in (nothing, outside a dialog). */
export function useCloseDialog() {
  return useContext(CloseContext);
}

/**
 * A form in a dialog, opened by a button or, with `card`, by a whole card.
 * The forms inside save with their own actions and show their own status.
 */
export function FormDialog({
  title,
  label,
  card,
  variant = "default",
  wide,
  children,
}: {
  title: string;
  label: React.ReactNode;
  card?: true;
  variant?: "default" | "outline" | "ghost";
  /** Room for a diagram editor. */
  wide?: true;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {card ? (
          <button
            type="button"
            className="flex h-full w-full flex-col gap-1 rounded-xl border bg-card p-4 text-left hover:bg-accent/40"
          >
            {label}
          </button>
        ) : (
          <Button size="sm" variant={variant}>
            {label}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent
        className={`max-h-[90dvh] overflow-y-auto ${wide ? "sm:max-w-3xl" : ""}`}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <CloseContext.Provider value={close}>{children}</CloseContext.Provider>
      </DialogContent>
    </Dialog>
  );
}
