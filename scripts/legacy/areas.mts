/**
 * Which old SQLite tables belong to which migration step (README, "Migration
 * plan"). Every table in the old database must be listed exactly once: the
 * legacy tool refuses to run if the old app gains a table that isn't here.
 */
export const AREAS = {
  // Everyone in the old app (parents too). Loaded with every area.
  core: ["kids"],

  // Step 3
  meals: [
    "bulk_item_recipes",
    "bulk_items",
    "costco_receipts",
    "food_items",
    "grocery_items",
    "grocery_meal_checks",
    "kid_meal_favorites",
    "meal_logs",
    "meal_plan",
    "nutrition_goals",
    "pantry_items",
    "pantry_locations",
    "price_book_entries",
    "price_links",
    "price_name_aliases",
    "price_pack_sizes",
    "price_watch_items",
    "price_watch_links",
    "purchases",
    "recipe_addons",
    "recipe_cost_shares",
    "recipe_ideas",
    "recipe_ingredients",
    "recipe_kid_substitutions",
    "recipes",
    "theme_nights",
  ],

  // Step 4 (kids' screen time and pocket money included: kid-readable)
  fitness: [
    "allowance_ledger",
    "behavior_log",
    "bonus_jobs",
    "exercise_assignments",
    "exercise_categories",
    "exercises",
    "goalie_drills",
    "goalie_resources",
    "goalie_session_drills",
    "goalie_sessions",
    "kid_exercise_goals",
    "kid_exercise_rates",
    "kid_focus_notes",
    "kid_goal_completions",
    "kid_goals",
    "kid_reward_claims",
    "logs",
    "redemptions",
    "savings_ledger",
    "screen_usage_logs",
    "workout_exercises",
    "workout_plan",
    "workouts",
  ],

  // Step 5 (parent-only)
  finance: [
    "budget_categories",
    "finance_amount_history",
    "finance_bills",
    "finance_card_moves",
    "finance_decisions",
    "finance_fund_inflows",
    "finance_fund_item_payments",
    "finance_fund_items",
    "finance_funds",
    "finance_income",
    "finance_log",
    "finance_pending",
    "finance_sync_state",
    "finance_ws_moves",
    "household_budget",
    "sale_items",
  ],

  // Step 6
  home: [
    "calendar_events",
    // Saved places the calendar drives to.
    "household_settings",
    "locations",
    "maintenance_tasks",
    "parent_task_completions",
    "parent_tasks",
    "reno_dependencies",
    "reno_expenses",
    "reno_issues",
    "reno_projects",
    "reno_steps",
  ],

  // The old app's own bookkeeping. Never loaded.
  skip: ["migrations_applied"],
} as const satisfies Record<string, readonly string[]>;

export type Area = Exclude<keyof typeof AREAS, "skip">;

export const LOADABLE_AREAS = Object.keys(AREAS).filter(
  (a) => a !== "skip",
) as Area[];

/** Tables to load for an area. `core` comes along with every area. */
export function tablesFor(area: Area | "all"): string[] {
  if (area === "all") {
    return LOADABLE_AREAS.flatMap((a) => [...AREAS[a]]);
  }
  return [...new Set([...AREAS.core, ...AREAS[area]])];
}

/** Problems with the map against the tables actually in the snapshot. */
export function checkAreaMap(snapshotTables: string[]): string[] {
  const problems: string[] = [];
  const seen = new Map<string, string>();
  for (const [area, tables] of Object.entries(AREAS)) {
    for (const t of tables) {
      if (seen.has(t))
        problems.push(`${t} is in both ${seen.get(t)} and ${area}`);
      seen.set(t, area);
    }
  }
  for (const t of snapshotTables) {
    if (!seen.has(t))
      problems.push(
        `${t} (new in the old app) has no area in scripts/legacy/areas.ts`,
      );
  }
  for (const t of seen.keys()) {
    if (!snapshotTables.includes(t))
      problems.push(`${t} is listed but not in the snapshot`);
  }
  return problems;
}
