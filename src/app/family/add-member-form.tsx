"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { addFamilyMember, type AddMemberState } from "./actions";

// TODO (UX): plain working starter.
export function AddMemberForm() {
  const [state, action, pending] = useActionState(
    addFamilyMember,
    {} as AddMemberState,
  );

  return (
    // key resets the fields after a successful add
    <form
      key={state.ok ? state.message : "form"}
      action={action}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="displayName">Name</Label>
        <Input id="displayName" name="displayName" maxLength={40} required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="off"
          required
        />
      </div>
      <fieldset className="flex gap-6 text-sm">
        <legend className="mb-2 text-sm font-medium">Role</legend>
        <label className="flex items-center gap-2">
          <input type="radio" name="role" value="kid" defaultChecked /> Kid
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name="role" value="parent" /> Parent
        </label>
      </fieldset>
      <p
        aria-live="polite"
        className={`min-h-5 text-sm ${state.ok ? "text-foreground" : "text-destructive"}`}
      >
        {state.message}
      </p>
      <Button type="submit" disabled={pending}>
        {pending ? "Adding…" : "Add to family"}
      </Button>
    </form>
  );
}
