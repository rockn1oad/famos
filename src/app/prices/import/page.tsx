import type { Metadata } from "next";
import Link from "next/link";

import { requireParent } from "@/lib/auth/dal";

import { ReceiptImport } from "./receipt-import";

export const metadata: Metadata = { title: "Import a receipt" };

// TODO (UX): plain working starter.
export default async function ImportPage() {
  await requireParent();
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/prices" className="text-sm text-muted-foreground">
        ← Price book
      </Link>
      <h1 className="text-2xl font-semibold">Import a Costco receipt</h1>
      <p className="text-sm text-muted-foreground">
        On costco.ca, open Orders &amp; Purchases, open the receipt, and print
        it to PDF. The file isn&apos;t kept.
      </p>
      <ReceiptImport />
    </main>
  );
}
