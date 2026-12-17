"use client";

import { useActionState, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { clearList as clearExercises } from "@/lib/exercise/sync";
import { clearList } from "@/lib/grocery/sync";

import { sendCode, verifyCode, type SignInState } from "./actions";

// TODO (UX): plain working starter. Two steps: email, then the 6-digit code.
export function SignInForm() {
  const [sendState, sendAction, sending] = useActionState(sendCode, {
    step: "email",
  } as SignInState);
  const [verifyState, verifyAction, verifying] = useActionState(verifyCode, {
    step: "code",
  } as SignInState);
  // Lets "use a different email" go back without a server round trip.
  const [editingEmail, setEditingEmail] = useState(false);

  // Signed out: drop the saved shopping list from this device.
  useEffect(() => {
    clearList();
    clearExercises();
  }, []);

  const email = sendState.email ?? "";
  const onCodeStep =
    sendState.step === "code" && !editingEmail && verifyState.step !== "email";

  if (!onCodeStep) {
    return (
      <form
        action={(formData) => {
          setEditingEmail(false);
          return sendAction(formData);
        }}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            defaultValue={email}
            required
            autoFocus
          />
        </div>
        <ErrorText message={sendState.error ?? verifyState.error} />
        <Button type="submit" disabled={sending}>
          {sending ? "Sending…" : "Email me a code"}
        </Button>
      </form>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        If <strong className="text-foreground">{email}</strong> is in your
        family, a 6-digit code is on its way. It expires in 10 minutes.
      </p>

      <form action={verifyAction} className="flex flex-col gap-4">
        <input type="hidden" name="email" value={email} />
        <div className="flex flex-col gap-2">
          <Label htmlFor="code">Code</Label>
          <Input
            id="code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]{6,7}"
            maxLength={7}
            required
            autoFocus
          />
        </div>
        <ErrorText message={verifyState.error} />
        <Button type="submit" disabled={verifying}>
          {verifying ? "Checking…" : "Sign in"}
        </Button>
      </form>

      <div className="flex justify-between gap-2">
        <form action={sendAction}>
          <input type="hidden" name="email" value={email} />
          <Button
            type="submit"
            variant="link"
            className="px-0"
            disabled={sending}
          >
            Send a new code
          </Button>
        </form>
        <Button
          type="button"
          variant="link"
          className="px-0"
          onClick={() => setEditingEmail(true)}
        >
          Use a different email
        </Button>
      </div>
    </div>
  );
}

function ErrorText({ message }: { message?: string }) {
  return (
    <p aria-live="polite" className="min-h-5 text-sm text-destructive">
      {message}
    </p>
  );
}
