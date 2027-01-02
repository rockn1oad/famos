import type { Metadata } from "next";

import { ExerciseLog } from "./exercise-log";

export const metadata: Metadata = { title: "Exercise" };

// Deliberately has no server data and no sign-in check: it's an empty shell
// that the service worker saves, so it opens with no signal. Everything is
// read by the browser with the signed-in person's session, and RLS protects it.
export default function ExercisePage() {
  return <ExerciseLog />;
}
