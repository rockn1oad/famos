import type { Metadata } from "next";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireParent } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

import { AddMemberForm } from "./add-member-form";

export const metadata: Metadata = { title: "Family" };

// TODO (UX): plain working starter. Parents only.
export default async function FamilyPage() {
  await requireParent();

  // Regular client: RLS limits this to the parent's own family.
  const supabase = await createClient();
  const [{ data: family }, { data: members }] = await Promise.all([
    supabase.from("families").select("name").maybeSingle(),
    supabase
      .from("profiles")
      .select("id, display_name, role")
      .order("role")
      .order("display_name"),
  ]);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-6">
      <Link href="/" className="text-sm text-muted-foreground">
        ← Home
      </Link>

      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">{family?.name ?? "Family"}</CardTitle>
          <CardDescription>Everyone who can sign in.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col gap-2">
            {members?.map((m) => (
              <li key={m.id} className="flex items-center justify-between">
                <span>{m.display_name}</span>
                <Badge variant="secondary">{m.role}</Badge>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Add someone</CardTitle>
          <CardDescription>
            They sign in with a code sent to this email. Kids need their own
            email address.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AddMemberForm />
        </CardContent>
      </Card>
    </main>
  );
}
