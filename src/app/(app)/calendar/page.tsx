import type { Metadata } from "next";
import Link from "next/link";

import { EventForm, PlaceForm } from "@/app/(app)/calendar/forms";
import { requireProfile } from "@/lib/auth/dal";
import {
  clashes,
  clock,
  daysFrom,
  gettingThere,
  KINDS,
  onDay,
} from "@/lib/calendar/rules";
import { addDays, formatDay, today } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Calendar" };

/** How far ahead the first screen looks. */
const AHEAD = 30;

// TODO (UX): plain working starter.
export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const me = await requireProfile();
  const parent = me.role === "parent";
  const now = today();
  const { month } = await searchParams;
  const chosen = /^\d{4}-(0[1-9]|1[0-2])$/.test(month ?? "") ? month! : null;
  // A chosen month, or the next few weeks from today.
  const first = chosen ? `${chosen}-01` : now;
  const last = chosen
    ? addDays(`${addDays(first, 32).slice(0, 7)}-01`, -1)
    : addDays(now, AHEAD);
  const step = (by: number) =>
    addDays(
      by < 0 ? addDays(first.slice(0, 8) + "01", -1) : addDays(last, 1),
      0,
    ).slice(0, 7);

  const supabase = await createClient();
  const [people, places, events] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, name:display_name, role")
      .order("role", { ascending: false })
      .order("display_name"),
    supabase.from("calendar_places").select("*").order("name"),
    // Row security already limits what a kid gets.
    supabase
      .from("calendar_events")
      .select("*")
      .lte("start_date", last)
      .gte("end_date", first)
      .order("start_date")
      .order("start_time", { nullsFirst: false }),
  ]);
  const error = people.error ?? places.error ?? events.error;
  if (error) throw new Error(error.message);
  const all = events.data!;
  const name = (id: string) => people.data!.find((p) => p.id === id)?.name;
  const parents = people.data!.filter((p) => p.role === "parent");
  const days = daysFrom(first, last).filter((d) =>
    all.some((e) => onDay(e, d)),
  );

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6">
      <Link href="/" className="text-sm text-muted-foreground">
        ← Home
      </Link>
      <h1 className="text-2xl font-semibold">Calendar</h1>
      <nav className="flex gap-4 text-sm">
        <Link href={`/calendar?month=${step(-1)}`} className="underline">
          ← Earlier
        </Link>
        <Link href="/calendar" className="underline">
          Coming up
        </Link>
        <Link href={`/calendar?month=${step(1)}`} className="underline">
          Later →
        </Link>
      </nav>
      <p className="font-medium">
        {chosen
          ? new Intl.DateTimeFormat("en-CA", {
              timeZone: "UTC",
              month: "long",
              year: "numeric",
            }).format(new Date(`${first}T00:00:00Z`))
          : `The next ${AHEAD} days`}
      </p>

      {parent && (
        <details>
          <summary className="font-medium">Add an event</summary>
          <EventForm
            people={people.data!}
            parents={parents}
            places={places.data!}
            day={now}
          />
        </details>
      )}

      {days.length === 0 && <p>Nothing planned.</p>}
      {days.map((day) => (
        <section key={day}>
          <h2 className="font-medium">
            {day === now ? "Today · " : ""}
            {formatDay(day)}
          </h2>
          <ul className="divide-y">
            {all
              .filter((e) => onDay(e, day))
              .map((e) => {
                const place = places.data!.find((p) => p.id === e.place_id);
                const kind = KINDS.find((k) => k.key === e.kind);
                const trip = gettingThere(e);
                const who = e.who.map(name).filter(Boolean).join(", ");
                const line = (
                  <>
                    {kind?.icon} {e.title}
                    <span className="text-sm text-muted-foreground">
                      {e.start_time && ` · ${clock(e.start_time)}`}
                      {` · ${who || "Everyone"}`}
                      {place && ` · ${place.name}`}
                      {e.driver_id && ` · ${name(e.driver_id)} drives`}
                    </span>
                  </>
                );
                if (!parent) {
                  return (
                    <li key={e.id} className="py-2">
                      {line}
                    </li>
                  );
                }
                return (
                  <li key={e.id} className="py-2">
                    <details>
                      <summary>{line}</summary>
                      <p className="pt-1 text-sm">
                        {trip.arrive &&
                          `Be there ${clock(trip.arrive.from)}–${clock(trip.arrive.to)}. `}
                        {trip.leaveBy !== null &&
                          `Leave by ${clock(trip.leaveBy)}. `}
                        {trip.drive &&
                          `${trip.drive.low}–${trip.drive.high} min drive.`}
                      </p>
                      {(e.detail || e.note) && (
                        <p className="text-sm">
                          {[e.detail, e.note].filter(Boolean).join(" · ")}
                        </p>
                      )}
                      {clashes(e, all).map((c) => (
                        <p
                          key={c.other.id}
                          className="text-sm text-destructive"
                        >
                          {c.level === "same day"
                            ? "Same day as"
                            : c.level === "clash"
                              ? "Clashes with"
                              : "Tight with"}{" "}
                          {c.other.title}
                        </p>
                      ))}
                      <EventForm
                        event={e}
                        people={people.data!}
                        parents={parents}
                        places={places.data!}
                        day={day}
                      />
                    </details>
                  </li>
                );
              })}
          </ul>
        </section>
      ))}

      {parent && (
        <details>
          <summary className="font-medium">Places</summary>
          <details>
            <summary>Add a place</summary>
            <PlaceForm />
          </details>
          <ul className="divide-y">
            {places.data!.map((p) => (
              <li key={p.id} className="py-2">
                <details>
                  <summary>
                    {p.name}
                    {p.drive_minutes && ` · ${p.drive_minutes} min`}
                  </summary>
                  <PlaceForm place={p} />
                </details>
              </li>
            ))}
          </ul>
        </details>
      )}
    </main>
  );
}
