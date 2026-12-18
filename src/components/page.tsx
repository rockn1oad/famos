import { formatDayLong, today } from "@/lib/dates";

/** The page frame: padding and width. `wide` for grids, narrow for forms. */
export function Page({
  wide,
  children,
}: {
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <main
      className={`mx-auto flex w-full flex-1 flex-col gap-6 p-4 md:p-8 ${wide ? "max-w-6xl" : "max-w-4xl"}`}
    >
      {children}
    </main>
  );
}

/** Today's date over a large title, with room on the right for figures. */
export function PageHeader({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div>
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {formatDayLong(today())}
        </p>
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      </div>
      {children && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {children}
        </div>
      )}
    </header>
  );
}

/** A big number with a small label, for the header ("45 to buy"). */
export function Stat({
  value,
  label,
}: {
  value: React.ReactNode;
  label: string;
}) {
  return (
    <p className="flex items-baseline gap-1.5">
      <span className="text-2xl font-bold tabular-nums">{value}</span>
      <span className="text-muted-foreground">{label}</span>
    </p>
  );
}
