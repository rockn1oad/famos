import { LinkTabs } from "@/components/link-tabs";
import { Page, PageHeader } from "@/components/page";

const TABS = [
  { key: "practices", label: "Practices", href: "/goalie" },
  { key: "drills", label: "Drills", href: "/goalie/drills" },
  { key: "links", label: "Saved links", href: "/goalie/links" },
];

/** The title and tab strip shared by the goalie screens. */
export function GoalieHeader({
  active,
  children,
}: {
  active: string;
  children?: React.ReactNode;
}) {
  return (
    <>
      <PageHeader title="Goalie practice">{children}</PageHeader>
      <LinkTabs label="Goalie practice" active={active} tabs={TABS} />
    </>
  );
}

export { Page };
