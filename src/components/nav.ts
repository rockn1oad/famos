import {
  CalendarDays,
  CircleDollarSign,
  Dumbbell,
  Hammer,
  House,
  ListChecks,
  Target,
  Users,
  UtensilsCrossed,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  /** Parents only. */
  parent?: true;
  /** A full page load, so the offline copy is used (see the service worker). */
  reload?: true;
};

export const NAV: { label: string; items: NavItem[] }[] = [
  {
    label: "Family",
    items: [
      { title: "Today", href: "/", icon: House },
      { title: "Calendar", href: "/calendar", icon: CalendarDays },
      { title: "People", href: "/family", icon: Users, parent: true },
    ],
  },
  {
    label: "Meals",
    items: [
      { title: "Meal plan", href: "/meals", icon: UtensilsCrossed },
      { title: "Recipes", href: "/recipes", icon: UtensilsCrossed },
      { title: "Pantry", href: "/pantry", icon: ListChecks },
      { title: "Grocery", href: "/grocery", icon: ListChecks, reload: true },
      {
        title: "Prices",
        href: "/prices",
        icon: CircleDollarSign,
        parent: true,
      },
    ],
  },
  {
    label: "Kids",
    items: [
      { title: "Goals", href: "/goals", icon: Target },
      { title: "Pocket money", href: "/money", icon: Wallet },
      { title: "Exercise", href: "/exercise", icon: Dumbbell, reload: true },
      { title: "Goalie", href: "/goalie", icon: Target, parent: true },
      { title: "Focus notes", href: "/focus", icon: ListChecks, parent: true },
    ],
  },
  {
    label: "Money",
    items: [{ title: "Budget", href: "/budget", icon: Wallet, parent: true }],
  },
  {
    label: "Home",
    items: [
      {
        title: "Maintenance",
        href: "/maintenance",
        icon: Wrench,
        parent: true,
      },
      {
        title: "Renovations",
        href: "/renovations",
        icon: Hammer,
        parent: true,
      },
    ],
  },
];

export const visible = (item: NavItem, role: string) =>
  !item.parent || role === "parent";

/** Whether the current page belongs to this item ("/" only matches itself). */
export const isActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname.startsWith(href);
