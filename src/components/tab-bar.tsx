"use client";

import {
  CalendarDays,
  Ellipsis,
  House,
  Target,
  UtensilsCrossed,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { isActive } from "@/components/nav";
import { useSidebar } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

const TABS = [
  { title: "Today", href: "/", icon: House },
  { title: "Calendar", href: "/calendar", icon: CalendarDays },
  { title: "Meals", href: "/meals", icon: UtensilsCrossed },
  { title: "Kids", href: "/goals", icon: Target },
];

/** Phone navigation. "More" opens the full sidebar as a sheet. */
export function TabBar() {
  const pathname = usePathname();
  const { toggleSidebar } = useSidebar();
  const tab =
    "flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium";

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 flex border-t bg-sidebar/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      {TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className={cn(
            tab,
            isActive(pathname, t.href)
              ? "text-primary"
              : "text-muted-foreground",
          )}
        >
          <t.icon className="size-5" />
          {t.title}
        </Link>
      ))}
      <button
        type="button"
        onClick={toggleSidebar}
        className={cn(tab, "text-muted-foreground")}
      >
        <Ellipsis className="size-5" />
        More
      </button>
    </nav>
  );
}
