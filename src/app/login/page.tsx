import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getClaims, getCurrentProfile } from "@/lib/auth/dal";

import { signOut } from "./actions";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

// TODO (UX): plain working starter.
export default async function LoginPage() {
  if (await getCurrentProfile()) redirect("/");

  // Signed in, but no profile: the account exists without a family. Only
  // happens if someone was added in the dashboard but not given a profile.
  const orphaned = Boolean(await getClaims());

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 p-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Sign in to FamOS</CardTitle>
          <CardDescription>
            {orphaned
              ? "This account isn't part of a family yet. Ask a parent to add you."
              : "We'll email you a 6-digit code."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {orphaned ? (
            <form action={signOut}>
              <Button type="submit" variant="outline" className="w-full">
                Sign out
              </Button>
            </form>
          ) : (
            <SignInForm />
          )}
        </CardContent>
      </Card>
    </main>
  );
}
