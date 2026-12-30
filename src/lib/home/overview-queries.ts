import "server-only";

import { addDays } from "@/lib/dates";
import { streaks } from "@/lib/exercise/rules";
import { goalDone, nextBillDue, weekAhead } from "@/lib/home/overview";
import { getPlan } from "@/lib/meals/queries";
import { allRows } from "@/lib/money/bank";
import { monthlyPay } from "@/lib/money/plan";
import { scheduledOn, sum } from "@/lib/pocket/rules";
import { createClient } from "@/lib/supabase/server";

/**
 * Everything the home page shows. All reads use the signed-in user's client,
 * so row security decides what comes back; parent-only areas are also skipped
 * for kids so they don't cost a query.
 */
export async function getOverview(
  me: { id: string; role: string },
  today: string,
) {
  const parent = me.role === "parent";
  const supabase = await createClient();
  const week = weekAhead(today);
  const monthAgo = addDays(today, -60);

  const ok = <D>(r: {
    data: D | null;
    count?: number | null;
    error: { message: string } | null;
  }) => {
    if (r.error) throw new Error(r.error.message);
    return { data: r.data as D, count: r.count ?? null };
  };

  const [plan, events, groceries, kids] = await Promise.all([
    getPlan(today, 1),
    supabase
      .from("calendar_events")
      .select("id, kind, title, start_date, end_date, start_time, who")
      .lte("start_date", week)
      .gte("end_date", today)
      .order("start_date")
      .order("start_time", { nullsFirst: false })
      .then(ok),
    supabase
      .from("grocery_items")
      .select("id", { count: "exact", head: true })
      .eq("checked", false)
      .then(ok),
    // Parents see each kid; a kid sees themself.
    (parent
      ? supabase
          .from("profiles")
          .select("id, name:display_name")
          .eq("role", "kid")
      : supabase
          .from("profiles")
          .select("id, name:display_name")
          .eq("id", me.id)
    )
      .order("display_name")
      .then(ok),
  ]);

  const kidIds = kids.data.map((k) => k.id);
  const [goals, done, logs, spending, savings] = await Promise.all([
    supabase
      .from("goals")
      .select("id, profile_id, days, target_minutes")
      .in("profile_id", kidIds)
      .eq("active", true)
      .then(ok),
    supabase
      .from("goal_completions")
      .select("goal_id, profile_id, minutes")
      .in("profile_id", kidIds)
      .eq("done_on", today)
      .then(ok),
    supabase
      .from("exercise_logs")
      .select("profile_id, log_date, minutes_earned")
      .in("profile_id", kidIds)
      .gte("log_date", monthAgo)
      .then(ok),
    supabase
      .from("allowance_entries")
      .select("profile_id, amount")
      .in("profile_id", kidIds)
      .then(ok),
    supabase
      .from("savings_entries")
      .select("profile_id, amount")
      .in("profile_id", kidIds)
      .then(ok),
  ]);

  const weekStart = addDays(today, -6);
  const kidCards = kids.data.map((k) => {
    const todays = goals.data.filter(
      (g) => g.profile_id === k.id && scheduledOn(g.days, today),
    );
    const finished = todays.filter((g) =>
      goalDone(
        g,
        done.data.find((c) => c.goal_id === g.id),
      ),
    ).length;
    const mine = logs.data.filter((l) => l.profile_id === k.id);
    return {
      ...k,
      goalsTotal: todays.length,
      goalsDone: finished,
      exerciseMinutes: Math.round(
        mine
          .filter((l) => l.log_date >= weekStart)
          .reduce((n, l) => n + Number(l.minutes_earned), 0),
      ),
      streak: streaks(
        mine.map((l) => l.log_date),
        today,
      ).current,
      spending: sum(spending.data.filter((e) => e.profile_id === k.id)),
      savings: sum(savings.data.filter((e) => e.profile_id === k.id)),
    };
  });

  // The kid view stops here: no household money or home jobs.
  const base = {
    dinner: plan.plan.find((p) => p.meal_slot === "dinner") ?? null,
    lunch: plan.plan.find((p) => p.meal_slot === "lunch") ?? null,
    events: events.data.filter(
      (e) => parent || e.who.length === 0 || e.who.includes(me.id),
    ),
    toBuy: groceries.count ?? 0,
    kids: kidCards,
  };
  if (!parent) {
    return { ...base, bills: [], funds: [], jobs: [], steps: [], money: null };
  }

  const [bills, funds, jobs, steps, incomes, spent] = await Promise.all([
    supabase
      .from("finance_bills")
      .select("id, icon, name, monthly, due_day, paid_on, type")
      .gt("due_day", 0)
      .in("type", ["bill", "loan", "variable"])
      .then(ok),
    supabase
      .from("finance_funds")
      .select("id, icon, name, saved, goal, monthly")
      .not("goal", "is", null)
      .order("sort_order")
      .then(ok),
    supabase
      .from("maintenance_jobs")
      .select("id, icon, name, next_due")
      .eq("active", true)
      .not("next_due", "is", null)
      .lte("next_due", week)
      .order("next_due")
      .then(ok),
    supabase
      .from("renovation_steps")
      .select(
        "id, name, priority, project:renovation_projects!inner(id, name, icon)",
      )
      .eq("done", false)
      .in("priority", ["urgent", "high"])
      .eq("renovation_projects.active", true)
      .limit(5)
      .then(ok),
    supabase.from("finance_incomes").select("biweekly").then(ok),
    allRows((from, to) =>
      supabase
        .from("finance_log")
        .select("amount")
        .gte("log_date", `${today.slice(0, 7)}-01`)
        .lte("log_date", today)
        .order("id")
        .range(from, to),
    ),
  ]);

  return {
    ...base,
    bills: bills.data
      .map((b) => ({ ...b, ...nextBillDue(b, today) }))
      .filter((b) => b.days <= 14)
      .sort((a, b) => a.days - b.days),
    funds: funds.data,
    jobs: jobs.data,
    steps: steps.data,
    // "In" is the planned take-home: deposits aren't recorded yet.
    money: {
      expectedIn: incomes.data.reduce(
        (n, i) => n + monthlyPay(Number(i.biweekly)),
        0,
      ),
      spent: spent.reduce((n, e) => n + Number(e.amount), 0),
    },
  };
}
