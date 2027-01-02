import { AppSidebar } from "@/components/app-sidebar";
import { TabBar } from "@/components/tab-bar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

/** The wrapper every signed-in page sits in: sidebar, or tab bar on a phone. */
export function AppShell({
  name,
  role,
  defaultOpen,
  children,
}: {
  name: string;
  role: string;
  defaultOpen: boolean;
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider
      defaultOpen={defaultOpen}
      style={{ "--sidebar-width": "15rem" } as React.CSSProperties}
    >
      <AppSidebar name={name} role={role} />
      <SidebarInset className="pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
        {children}
      </SidebarInset>
      <TabBar />
    </SidebarProvider>
  );
}
