import Link from "next/link";

import { Page, PageHeader } from "@/components/page";
import { requireProfile } from "@/lib/auth/dal";
import { clock } from "@/lib/calendar/rules";
import { daysBetween, FAMILY_TIME_ZONE, formatDay, today } from "@/lib/dates";
import { dueLabel, dueStatus } from "@/lib/home/maintenance";
import { relativeDay, splitJobs } from "@/lib/home/overview";
import { getOverview } from "@/lib/home/overview-queries";
import { SPECIAL_LABELS } from "@/lib/meals/slots";
import { dollars } from "@/lib/pocket/rules";
import { cn } from "@/lib/utils";

const KIND_ICON: Record<string, string> = {
  vacation: "✈️",
  sports: "🏒",
  clinic: "🩺",
  playdate: "🧸",
  away: "🚗",
};

function greeting() {
  const hour = Number(
    new Intl.DateTimeFormat("en-CA", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: FAMILY_TIME_ZONE,
    }).format(new Date()),
  );
  return hour < 12
    ? "Good morning"
    : hour < 18
      ? "Good afternoon"
      : "Good evening";
}

/** A titled card; the title links to the full screen. */
function Panel({
  title,
  href,
  className,
  children,
}: {
  title: string;
  href?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "flex flex-col gap-3 rounded-2xl border bg-card p-5 shadow-xs",
        className,
      )}
    >
      <header className="flex items-baseline justify-between">
        <h2 className="font-semibold">{title}</h2>
        {href && (
          <Link href={href} className="text-sm text-primary">
            See all
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}

const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="text-sm text-muted-foreground">{children}</p>
);

function Row({
  icon,
  title,
  note,
  tone,
}: {
  icon: React.ReactNode;
  title: string;
  note: string;
  tone?: "bad" | "warn";
}) {
  return (
    <li className="flex items-center gap-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-lg">
        {icon}
      </span>
      <span className="min-w-0 flex-1 truncate">{title}</span>
      <span
        className={cn(
          "shrink-0 text-sm text-muted-foreground",
          tone === "bad" && "font-medium text-bad",
          tone === "warn" && "font-medium text-warn",
        )}
      >
        {note}
      </span>
    </li>
  );
}

function Bar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="h-2 overflow-hidden rounded-full bg-muted">
      <div
        className="h-full rounded-full bg-primary"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

// TODO (UX): a working starter overview; restyle freely.
export default async function Home() {
  const me = await requireProfile();
  const parent = me.role === "parent";
  const date = today();
  const o = await getOverview(me, date);

  const meal = (m: typeof o.dinner) =>
    m?.recipe
      ? { icon: m.recipe.icon, name: m.recipe.name }
      : m?.special
        ? {
            icon: m.special === "eatout" ? "🍔" : "🥡",
            name: SPECIAL_LABELS[m.special as keyof typeof SPECIAL_LABELS],
          }
        : null;
  const dinner = meal(o.dinner);
  const lunch = meal(o.lunch);

  const billsDue = o.bills.reduce((n, b) => n + Number(b.monthly), 0);
  const jobs = splitJobs(o.jobs, date);
  const todayEvents = o.events.filter((e) => e.start_date <= date);
  const laterEvents = o.events.filter((e) => e.start_date > date);

  const eventRow = (e: (typeof o.events)[number]) => {
    const start = e.start_date < date ? date : e.start_date;
    const away = daysBetween(date, start);
    const when =
      e.end_date > e.start_date
        ? `${formatDay(e.start_date)} – ${formatDay(e.end_date)}`
        : away <= 1
          ? relativeDay(away)
          : formatDay(start);
    return (
      <Row
        key={e.id}
        icon={KIND_ICON[e.kind] ?? "📅"}
        title={e.title}
        note={e.start_time ? `${when}, ${clock(e.start_time)}` : when}
      />
    );
  };

  const jobRow = (j: (typeof o.jobs)[number]) => {
    const { status, days } = dueStatus(j.next_due, date);
    return (
      <Row
        key={j.id}
        icon={j.icon}
        title={j.name}
        note={days === null ? "" : dueLabel(days)}
        tone={status === "overdue" ? "bad" : days === 0 ? "warn" : undefined}
      />
    );
  };

  return (
    <Page>
      <PageHeader title={`${greeting()}, ${me.display_name}`}>
        <p className="text-muted-foreground">
          {o.events.length} on the calendar
          {parent && o.bills.length > 0 && <> · {o.bills.length} bills due</>}
          {" · "}
          {o.toBuy} to buy
        </p>
      </PageHeader>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Panel title="Tonight" href="/meals">
          <ul className="flex flex-col gap-3">
            <Row
              icon={dinner?.icon ?? "🍽️"}
              title={dinner?.name ?? "Dinner: nothing planned"}
              note="Dinner"
            />
            <Row
              icon={lunch?.icon ?? "🥪"}
              title={lunch?.name ?? "Lunch: nothing planned"}
              note="Lunch"
            />
          </ul>
          <Link href="/grocery" className="text-sm text-primary">
            {o.toBuy} {o.toBuy === 1 ? "item" : "items"} on the grocery list
          </Link>
        </Panel>

        <Panel title="Today" href={parent ? "/maintenance" : "/calendar"}>
          {todayEvents.length + jobs.today.length === 0 ? (
            <Empty>Nothing due today.</Empty>
          ) : (
            <ul className="flex flex-col gap-3">
              {jobs.today.map(jobRow)}
              {todayEvents.map(eventRow)}
            </ul>
          )}
        </Panel>

        <Panel title="This week" href="/calendar">
          {laterEvents.length + jobs.week.length === 0 ? (
            <Empty>Nothing else in the next 6 days.</Empty>
          ) : (
            <ul className="flex flex-col gap-3">
              {jobs.week.map(jobRow)}
              {laterEvents.map(eventRow)}
            </ul>
          )}
        </Panel>

        {o.money && (
          <Panel title="Money this month" href="/budget">
            <dl className="flex flex-col gap-2">
              <div className="flex justify-between gap-3">
                <dt>Expected in</dt>
                <dd className="font-medium tabular-nums">
                  {dollars(o.money.expectedIn)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>Spent so far</dt>
                <dd className="font-medium tabular-nums">
                  {dollars(o.money.spent)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>Bills due, next 2 weeks</dt>
                <dd className="font-medium tabular-nums">
                  {dollars(billsDue)}
                </dd>
              </div>
            </dl>
          </Panel>
        )}

        {parent && (
          <Panel title="Bills coming up" href="/budget/bills">
            {o.bills.length === 0 ? (
              <Empty>Nothing due in the next 2 weeks.</Empty>
            ) : (
              <>
                <ul className="flex flex-col gap-3">
                  {o.bills.slice(0, 6).map((b) => (
                    <Row
                      key={b.id}
                      icon={b.icon}
                      title={`${b.name} · ${dollars(Number(b.monthly))}`}
                      note={
                        b.overdue
                          ? `Overdue (${formatDay(b.date)})`
                          : relativeDay(b.days)
                      }
                      tone={
                        b.overdue ? "bad" : b.days <= 3 ? "warn" : undefined
                      }
                    />
                  ))}
                </ul>
                <p className="text-sm text-muted-foreground">
                  {dollars(billsDue)} due in the next 2 weeks
                </p>
              </>
            )}
          </Panel>
        )}

        {parent && o.steps.length > 0 && (
          <Panel title="House projects" href="/renovations">
            <ul className="flex flex-col gap-3">
              {o.steps.map((t) => (
                <Row
                  key={t.id}
                  icon={t.project?.icon ?? "🛠"}
                  title={t.name}
                  note={t.project?.name ?? ""}
                  tone={t.priority === "urgent" ? "bad" : undefined}
                />
              ))}
            </ul>
          </Panel>
        )}

        {parent && (
          <Panel title="Money goals" href="/budget/funds">
            {o.funds.length === 0 ? (
              <Empty>No savings goals set up yet.</Empty>
            ) : (
              <ul className="flex flex-col gap-4">
                {o.funds.slice(0, 5).map((f) => (
                  <li key={f.id} className="flex flex-col gap-1.5">
                    <span className="flex justify-between gap-3">
                      <span className="truncate">
                        {f.icon} {f.name}
                      </span>
                      <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                        {dollars(Number(f.saved))} of {dollars(Number(f.goal))}
                      </span>
                    </span>
                    <Bar value={Number(f.saved)} max={Number(f.goal)} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}

        <Panel
          title={parent ? "Kids" : "My day"}
          href="/goals"
          className={parent ? "md:col-span-2 xl:col-span-3" : "xl:col-span-2"}
        >
          {o.kids.length === 0 ? (
            <Empty>No kids added yet.</Empty>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {o.kids.map((k) => (
                <div
                  key={k.id}
                  className="flex flex-col gap-3 rounded-xl bg-muted/50 p-4"
                >
                  <p className="font-semibold">{k.name}</p>
                  <div className="flex flex-col gap-1.5">
                    <span className="flex justify-between text-sm">
                      <span>Goals today</span>
                      <span className="tabular-nums">
                        {k.goalsDone} of {k.goalsTotal}
                      </span>
                    </span>
                    <Bar value={k.goalsDone} max={k.goalsTotal} />
                  </div>
                  <dl className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <dt className="text-muted-foreground">
                        Exercise, 7 days
                      </dt>
                      <dd className="font-medium tabular-nums">
                        {k.exerciseMinutes} min
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Streak</dt>
                      <dd className="font-medium">
                        {k.streak > 0
                          ? `🔥 ${k.streak} ${k.streak === 1 ? "day" : "days"}`
                          : "None yet"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Spending money</dt>
                      <dd className="font-medium tabular-nums">
                        {dollars(k.spending)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Savings</dt>
                      <dd className="font-medium tabular-nums">
                        {dollars(k.savings)}
                      </dd>
                    </div>
                  </dl>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </Page>
  );
}
