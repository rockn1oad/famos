import { cookies } from "next/headers";

import { AppShell } from "@/components/app-shell";
import { RememberMe } from "@/components/remember-me";
import { requireProfile } from "@/lib/auth/dal";

/** The signed-in shell: sidebar on a computer, tab bar on a phone. */
export default async function AppLayout({ children }: LayoutProps<"/">) {
  const me = await requireProfile();
  const open = (await cookies()).get("sidebar_state")?.value !== "false";

  return (
    <AppShell name={me.display_name} role={me.role} defaultOpen={open}>
      <RememberMe name={me.display_name} role={me.role} />
      {children}
    </AppShell>
  );
}
