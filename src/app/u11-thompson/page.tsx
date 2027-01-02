import type { Metadata } from "next";

import { TeamPage } from "@/components/coach/team-page";
import { teamBySlug } from "@/lib/coach/teams";

export const metadata: Metadata = {
  title: "U11 Thompson practice plan",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default function Page() {
  return <TeamPage team={teamBySlug("u11-thompson")!} />;
}
