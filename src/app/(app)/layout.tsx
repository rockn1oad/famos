import { cookies } from "next/headers";

import { AppSidebar } from "@/components/app-sidebar";
import { TabBar } from "@/components/tab-bar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { requireProfile } from "@/lib/auth/dal";

/** The signed-in shell: sidebar on a computer, tab bar on a phone. */
export default async function AppLayout({ children }: LayoutProps<"/">) {
  const me = await requireProfile();
  const open = (await cookies()).get("sidebar_state")?.value !== "false";

  return (
    <SidebarProvider
      defaultOpen={open}
      style={{ "--sidebar-width": "15rem" } as React.CSSProperties}
    >
      <AppSidebar name={me.display_name} role={me.role} />
      <SidebarInset className="pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
        {children}
      </SidebarInset>
      <TabBar />
    </SidebarProvider>
  );
}
