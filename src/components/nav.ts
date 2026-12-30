import {
  CalendarDays,
  ChefHat,
  Dumbbell,
  Hammer,
  House,
  Banknote,
  Brain,
  FileUp,
  Receipt,
  ReceiptText,
  Scale,
  ShoppingBasket,
  Vault,
  Landmark,
  PiggyBank,
  Refrigerator,
  ShieldHalf,
  ShoppingCart,
  Tags,
  Trophy,
  Users,
  Utensils,
  Wrench,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  /** Parents only. */
  parent?: true;
  /** Only highlights on this exact page, not the pages under it. */
  exact?: true;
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
      { title: "Meal plan", href: "/meals", icon: Utensils },
      { title: "Recipes", href: "/recipes", icon: ChefHat },
      { title: "Pantry", href: "/pantry", icon: Refrigerator },
      { title: "Grocery", href: "/grocery", icon: ShoppingCart, reload: true },
      {
        title: "Prices",
        href: "/prices",
        icon: Tags,
        parent: true,
      },
    ],
  },
  {
    label: "Kids",
    items: [
      { title: "Goals", href: "/goals", icon: Trophy },
      { title: "Pocket money", href: "/money", icon: PiggyBank },
      { title: "Exercise", href: "/exercise", icon: Dumbbell, reload: true },
      { title: "Goalie", href: "/goalie", icon: ShieldHalf, parent: true },
      { title: "Focus notes", href: "/focus", icon: Brain, parent: true },
    ],
  },
  {
    label: "Money",
    items: [
      {
        title: "Budget",
        href: "/budget",
        icon: Landmark,
        parent: true,
        exact: true,
      },
      {
        title: "Spending",
        href: "/budget/spending",
        icon: Receipt,
        parent: true,
      },
      {
        title: "Bills & loans",
        href: "/budget/bills",
        icon: ReceiptText,
        parent: true,
      },
      {
        title: "Grocery budget",
        href: "/budget/groceries",
        icon: ShoppingBasket,
        parent: true,
      },
      {
        title: "Sinking funds",
        href: "/budget/funds",
        icon: Vault,
        parent: true,
      },
      {
        title: "To decide",
        href: "/budget/decisions",
        icon: Scale,
        parent: true,
      },
      {
        title: "Payday plan",
        href: "/budget/payday",
        icon: Banknote,
        parent: true,
      },
      {
        title: "Bank import",
        href: "/budget/import",
        icon: FileUp,
        parent: true,
      },
    ],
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
export const isActive = (pathname: string, href: string, exact = false) =>
  href === "/" || exact ? pathname === href : pathname.startsWith(href);
