import { LinkTabs, type LinkTab } from "@/components/link-tabs";
import { Page, PageHeader } from "@/components/page";

const TABS: LinkTab[] = [
  { key: "overview", label: "Overview", href: "/budget" },
  { key: "spending", label: "Spending", href: "/budget/spending" },
  { key: "bills", label: "Bills & loans", href: "/budget/bills" },
  { key: "groceries", label: "Groceries", href: "/budget/groceries" },
  { key: "funds", label: "Sinking funds", href: "/budget/funds" },
  { key: "decisions", label: "To decide", href: "/budget/decisions" },
  { key: "payday", label: "Payday plan", href: "/budget/payday" },
  { key: "import", label: "Bank import", href: "/budget/import" },
];

/** The title and tab strip shared by every budget screen (parents only). */
export function BudgetHeader({
  active,
  children,
}: {
  active: string;
  children?: React.ReactNode;
}) {
  return (
    <>
      <PageHeader title="Budget">{children}</PageHeader>
      <LinkTabs label="Budget" active={active} tabs={TABS} />
    </>
  );
}

export { Page };
