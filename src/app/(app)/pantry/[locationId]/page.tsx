import { redirect } from "next/navigation";

/** Old links to one place now open the pantry page on that place. */
export default async function LocationPage({
  params,
}: PageProps<"/pantry/[locationId]">) {
  const { locationId } = await params;
  redirect(`/pantry?place=${encodeURIComponent(locationId)}`);
}
