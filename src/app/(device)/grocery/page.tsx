import type { Metadata } from "next";

import { GroceryList } from "./grocery-list";

export const metadata: Metadata = { title: "Grocery list" };

// Deliberately has no server data and no sign-in check: it's an empty shell
// that the service worker saves, so it opens with no signal. The list is read
// by the browser with the signed-in person's session, and RLS protects it.
export default function GroceryPage() {
  return <GroceryList />;
}
