-- Compare the imported money with legacy.*. Read-only, one result row per
-- check: npm run legacy -- check finance
with i as (select * from public.finance_incomes where legacy_id is not null),
  f as (select * from public.finance_funds where legacy_id is not null),
  b as (select * from public.finance_bills where legacy_id is not null),
  l as (select * from public.finance_log where legacy_id is not null)
select "check", expected::text, actual::text, (expected is not distinct from actual) as ok
from (
  select 'budget setting' as "check",
    (select sum(amount::numeric(12, 2) + goal::numeric(12, 2)) from legacy.household_budget) as expected,
    (select sum(amount + goal) from public.budget_settings) as actual
  union all select 'categories', (select count(*) from legacy.budget_categories), (select count(*) from public.budget_categories)
  union all select 'category targets', (select sum(target_pct::numeric(5, 2)) from legacy.budget_categories), (select sum(target_pct) from public.budget_categories)
  union all select 'incomes', (select count(*) from legacy.finance_income), (select count(*) from i)
  union all select 'take-home every 2 weeks', (select sum(biweekly::numeric(12, 2)) from legacy.finance_income), (select sum(biweekly) from i)
  union all select 'accounts and funds', (select count(*) from legacy.finance_funds), (select count(*) from f)
  union all select 'balances with another amount', 0,
    (select count(*) from legacy.finance_funds o left join f on f.legacy_id = o.id
      where f.saved is distinct from o.saved::numeric(12, 2) or f.monthly is distinct from o.monthly::numeric(12, 2)
         or f.key is distinct from o.key)
  union all select 'bills', (select count(*) from legacy.finance_bills), (select count(*) from b)
  union all select 'bills with another amount, type or day', 0,
    (select count(*) from legacy.finance_bills o left join b on b.legacy_id = o.id
      where b.monthly is distinct from o.monthly::numeric(12, 2) or b.type is distinct from o.type
         or b.due_day is distinct from o.due_day::int)
  union all select 'bills linked to an account', (select count(account_key) from legacy.finance_bills), (select count(fund_id) from b)
  union all select 'ticked bills', (select count(*) from legacy.finance_bills where paid <> 0), (select count(paid_on) from b)
  union all select 'amount history (deleted bills left out)',
    (select count(*) from legacy.finance_amount_history h
      where (h.kind = 'bill' and h.ref_id in (select id from legacy.finance_bills))
         or (h.kind = 'income' and h.ref_id in (select id from legacy.finance_income))),
    (select count(*) from public.finance_amount_history where legacy_id is not null)
  union all select 'planned fund items', (select count(*) from legacy.finance_fund_items), (select count(*) from public.finance_fund_items)
  union all select 'fund payments', (select sum(amount::numeric(12, 2)) from legacy.finance_fund_item_payments), (select sum(amount) from public.finance_fund_item_payments)
  union all select 'expected deposits', (select count(*) from legacy.finance_fund_inflows), (select count(*) from public.finance_fund_inflows)
  union all select 'open decisions', (select count(*) from legacy.finance_decisions), (select count(*) from public.finance_decisions)
  union all select 'log entries', (select count(*) from legacy.finance_log), (select count(*) from l)
  union all select 'log total', (select sum(amount::numeric(12, 2)) from legacy.finance_log), (select sum(amount) from l)
  union all select 'log entries with another date, category or amount', 0,
    (select count(*) from legacy.finance_log o left join l on l.legacy_id = o.id
      where l.log_date is distinct from o.log_date::date or l.category is distinct from o.category
         or l.amount is distinct from o.amount::numeric(12, 2) or l.settled is distinct from (o.settled <> 0))
  union all select 'card lines', (select sum(amount::numeric(12, 2)) from legacy.finance_card_moves), (select sum(amount) from public.finance_card_moves)
  union all select 'Wealthsimple lines', (select sum(amount::numeric(12, 2)) from legacy.finance_ws_moves), (select sum(amount) from public.finance_ws_moves)
  union all select 'lines in review', (select count(*) from legacy.finance_pending), (select count(*) from public.finance_pending)
  union all select 'import markers', (select count(*) from legacy.finance_sync_state), (select count(*) from public.finance_sync_state)
) c
