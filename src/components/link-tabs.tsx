import Link from "next/link";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type LinkTab = {
  key: string;
  label: string;
  href: string;
  /** A full page load (offline pages). */
  reload?: true;
};

/**
 * shadcn Tabs used as a row of links: the segmented control from the old
 * design. The page says which one is selected.
 */
export function LinkTabs({
  tabs,
  active,
  label,
}: {
  tabs: LinkTab[];
  active: string;
  label: string;
}) {
  return (
    <Tabs value={active} className="max-w-full">
      <TabsList
        aria-label={label}
        className="max-w-full justify-start overflow-x-auto"
      >
        {tabs.map((t) => (
          <TabsTrigger key={t.key} value={t.key} asChild>
            {t.reload ? (
              <a href={t.href}>{t.label}</a>
            ) : (
              <Link href={t.href}>{t.label}</Link>
            )}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
