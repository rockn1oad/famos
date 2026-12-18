import { Page, PageHeader } from "@/components/page";
import { LinkTabs, type LinkTab } from "@/components/link-tabs";

const TABS: (LinkTab & { parent?: true })[] = [
  { key: "plan", label: "Meal plan", href: "/meals" },
  { key: "recipes", label: "Recipes", href: "/recipes" },
  { key: "pantry", label: "Pantry", href: "/pantry" },
  { key: "grocery", label: "Shopping list", href: "/grocery", reload: true },
  { key: "prices", label: "Price book", href: "/prices", parent: true },
  { key: "log", label: "What I ate", href: "/meals/log" },
];

/** The title and tab strip shared by every meal screen. */
export function MealsHeader({
  active,
  role,
  children,
}: {
  active: string;
  role: string;
  children?: React.ReactNode;
}) {
  return (
    <>
      <PageHeader title="Meals & Groceries">{children}</PageHeader>
      <LinkTabs
        label="Meals"
        active={active}
        tabs={TABS.filter((t) => !t.parent || role === "parent")}
      />
    </>
  );
}

export { Page };
