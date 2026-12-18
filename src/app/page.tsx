import Link from "next/link";

import { signOut } from "@/app/login/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireProfile } from "@/lib/auth/dal";

// TODO (UX): placeholder home page so you can see the setup working.
// Replaced once sign-in (step 1) and the Meals area (step 3) exist.
export default async function Home() {
  const me = await requireProfile();

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-6 p-6">
      <Card>
        <CardHeader>
          <Badge variant="secondary">Foundation ready</Badge>
          <CardTitle className="text-2xl">FamOS</CardTitle>
          <CardDescription>
            Next.js, Tailwind, shadcn/ui, Supabase and an offline-ready PWA
            shell are set up. Next: sign-in, then Meals.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p>
            Signed in as <strong>{me.display_name}</strong> ({me.role})
          </p>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link href="/recipes">Recipes</Link>
            </Button>
            <Button asChild>
              <Link href="/meals">Meals</Link>
            </Button>
            <Button asChild>
              <Link href="/pantry">Pantry</Link>
            </Button>
            <Button asChild>
              {/* A full load, so the saved copy is used when offline. */}
              <a href="/grocery">Grocery</a>
            </Button>
            <Button asChild>
              <a href="/exercise">Exercise</a>
            </Button>
            <Button asChild>
              <Link href="/calendar">Calendar</Link>
            </Button>
            <Button asChild>
              <Link href="/goals">Goals</Link>
            </Button>
            <Button asChild>
              <Link href="/money">Pocket money</Link>
            </Button>
            {me.role === "parent" && (
              <Button asChild>
                <Link href="/goalie">Goalie</Link>
              </Button>
            )}
            {me.role === "parent" && (
              <Button asChild>
                <Link href="/focus">Focus notes</Link>
              </Button>
            )}
            {me.role === "parent" && (
              <Button asChild>
                <Link href="/maintenance">Maintenance</Link>
              </Button>
            )}
            {me.role === "parent" && (
              <Button asChild>
                <Link href="/renovations">Renovations</Link>
              </Button>
            )}
            {me.role === "parent" && (
              <Button asChild>
                <Link href="/prices">Prices</Link>
              </Button>
            )}
            {me.role === "parent" && (
              <Button asChild>
                <Link href="/budget">Budget</Link>
              </Button>
            )}
            {me.role === "parent" && (
              <Button asChild variant="outline">
                <Link href="/family">Family</Link>
              </Button>
            )}
            <form action={signOut}>
              <Button type="submit" variant="ghost">
                Sign out
              </Button>
            </form>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
