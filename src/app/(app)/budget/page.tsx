import type { Metadata } from "next";
import Link from "next/link";

import { AmountForm, CardBalanceForm } from "@/app/(app)/budget/forms";
import { BudgetHeader, Page } from "@/components/budget-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { requireParent } from "@/lib/auth/dal";
import { formatDay, today } from "@/lib/dates";
import { cardState } from "@/lib/money/bank";
import { monthlyPay, monthlyPlan } from "@/lib/money/plan";
import { cardSummary } from "@/lib/money/statement";
import { money as exact } from "@/lib/prices/price";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Budget" };

/** Whole dollars with a thousands separator, as in the design. */
const money = (n: number) => `$${Math.round(n).toLocaleString("en-CA")}`;

/** A month's amount as what it comes to every two weeks (26 pays a year). */
const biweekly = (monthly: number) => Math.round((monthly * 12) / 26);

export default async function BudgetPage() {
  await requireParent();
  const supabase = await createClient();
  const [incomes, bills, funds, waiting, review, card] = await Promise.all([
    supabase.from("finance_incomes").select("*").order("sort_order"),
    supabase.from("finance_bills").select("type, monthly"),
    supabase.from("finance_funds").select("monthly"),
    supabase.from("finance_log").select("amount").eq("settled", false),
    supabase
      .from("finance_pending")
      .select("*", { count: "exact", head: true })
      .eq("status", "pending"),
    cardState(supabase),
  ]);
  const error =
    incomes.error ??
    bills.error ??
    funds.error ??
    waiting.error ??
    review.error;
  if (error) throw new Error(error.message);

  const owed = card && cardSummary([], card.balance, card.counted).owed;
  const plan = monthlyPlan(incomes.data!, bills.data!, funds.data!);
  const spoken = plan.fixed + plan.variable;
  const saving = plan.savings + plan.setAside;
  const waitingTotal = waiting.data!.reduce((a, w) => a + w.amount, 0);

  const stats = [
    {
      label: "Take-home",
      value: plan.income,
      note: `${money(incomes.data!.reduce((a, i) => a + i.biweekly, 0))} every 2 weeks`,
    },
    { label: "Fixed + variable", value: spoken, note: "a month" },
    {
      label: "Saving & set aside",
      value: saving,
      note: `incl. ${money(plan.setAside)} sinking funds`,
    },
    {
      label: plan.left >= 0 ? "Unassigned" : "Over by",
      value: Math.abs(plan.left),
      note: plan.left >= 0 ? "room to breathe" : "more than comes in",
      bad: plan.left < 0,
    },
  ];
  // Slices of the take-home; the bar and the list use the same colours.
  const slices = [
    { label: "Home + loans", value: plan.fixed, color: "var(--chart-1)" },
    {
      label: "Living (variable)",
      value: plan.variable,
      color: "var(--chart-4)",
    },
    {
      label: "Savings + emergency",
      value: plan.savings,
      color: "var(--chart-2)",
    },
    { label: "Sinking funds", value: plan.setAside, color: "var(--chart-3)" },
    {
      label: "Unassigned",
      value: Math.max(plan.left, 0),
      color: "var(--chart-5)",
    },
  ];
  const share = (v: number) => (plan.income ? (v / plan.income) * 100 : 0);

  return (
    <Page wide>
      <BudgetHeader active="overview" />

      {(waitingTotal > 0 || !!review.count) && (
        <div className="flex flex-wrap gap-2">
          {waitingTotal > 0 && (
            <Button asChild variant="secondary" size="sm">
              <Link href="/budget/spending">
                {money(waitingTotal)} waiting on the credit card
              </Link>
            </Button>
          )}
          {!!review.count && (
            <Button asChild variant="secondary" size="sm">
              <Link href="/budget/review">
                {review.count} bank lines to review
              </Link>
            </Button>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="gap-1 p-4 shadow-none">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {s.label}
            </p>
            <p
              className={`text-2xl font-bold tabular-nums ${s.bad ? "text-destructive" : ""}`}
            >
              {money(s.value)}
            </p>
            <p className="text-xs text-muted-foreground">{s.note}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-xl">Where the money goes</CardTitle>
            <CardDescription>
              {money(plan.income - Math.max(plan.left, 0))} of{" "}
              {money(plan.income)}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div
              className="flex h-3 overflow-hidden rounded-full bg-muted"
              role="img"
              aria-label="Share of take-home by use"
            >
              {slices.map((s) => (
                <div
                  key={s.label}
                  style={{ width: `${share(s.value)}%`, background: s.color }}
                />
              ))}
            </div>
            <dl className="flex flex-col gap-2 text-sm">
              {slices.map((s) => (
                <div key={s.label} className="flex items-center gap-3">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ background: s.color }}
                  />
                  <dt className="flex-1 font-medium">{s.label}</dt>
                  <dd className="w-10 text-right text-muted-foreground tabular-nums">
                    {Math.round(share(s.value))}%
                  </dd>
                  <dd className="w-20 text-right font-semibold tabular-nums">
                    {money(s.value)}
                  </dd>
                  <dd className="hidden w-20 text-right text-muted-foreground tabular-nums sm:block">
                    {money(biweekly(s.value))} bw
                  </dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-xl">Who earns what</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {incomes.data!.map((i) => {
              const total = incomes.data!.reduce((a, x) => a + x.biweekly, 0);
              return (
                <div key={i.id} className="flex flex-col gap-2">
                  <div className="flex items-baseline justify-between">
                    <p className="font-medium">{i.name}</p>
                    <p className="font-semibold tabular-nums">
                      {money(i.biweekly)}
                      <span className="text-xs font-normal text-muted-foreground">
                        {" "}
                        every 2 weeks · {money(monthlyPay(i.biweekly))} a month
                      </span>
                    </p>
                  </div>
                  <Progress value={total ? (i.biweekly / total) * 100 : 0} />
                  <details>
                    <summary className="cursor-pointer text-sm text-primary">
                      Change
                    </summary>
                    <AmountForm
                      kind="income"
                      id={i.id}
                      current={i.biweekly}
                      today={today()}
                    />
                  </details>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="text-xl">Credit card</CardTitle>
          <CardDescription>
            {card
              ? `Owed: ${exact(owed!)} (checked ${formatDay(card.balance.as_of)}, plus imports)`
              : "Card balance not set."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <details>
            <summary className="cursor-pointer text-sm text-primary">
              Set what the card says now
            </summary>
            <CardBalanceForm />
          </details>
        </CardContent>
      </Card>
    </Page>
  );
}
