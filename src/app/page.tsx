import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

// TODO (UX): placeholder home page so you can see the setup working.
// Replaced once sign-in (step 1) and the Meals area (step 3) exist.
export default function Home() {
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
      </Card>
    </main>
  );
}
