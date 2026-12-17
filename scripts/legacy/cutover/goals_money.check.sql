-- Compare the imported goals and money with legacy.*. Read-only, one result row
-- per check: npm run legacy -- check goals_money
with
g as (select * from public.goals where legacy_id is not null),
a as (select * from public.allowance_entries where legacy_id is not null),
s as (select * from public.savings_entries where legacy_id is not null),
j as (select * from public.bonus_jobs where legacy_id is not null)
select "check", expected::text, actual::text, (expected is not distinct from actual) as ok
from (
  select 'goals' as "check", (select count(*) from legacy.kid_goals)::numeric as expected,
    (select count(*) from g)::numeric as actual
  union all select 'goals in use', (select count(*) from legacy.kid_goals where active <> 0),
    (select count(*) from g where active)
  union all select 'goals that differ', 0,
    (select count(*) from legacy.kid_goals o
       join legacy.member_map m on m.legacy_kid_id = o.kid_id
       left join g on g.legacy_id = o.id
      where g.profile_id is distinct from m.profile_id
         or g.title is distinct from o.label
         or g.kind is distinct from o.type
         or g.target_minutes is distinct from o.target_minutes::int)
  union all select 'ticks', (select count(*) from legacy.kid_goal_completions),
    (select count(*) from public.goal_completions where imported)
  union all select 'spending entries',
    (select count(*) from legacy.allowance_ledger where amount::numeric(10, 2) <> 0),
    (select count(*) from a)
  union all select 'spending balances that differ', 0,
    (select count(*) from legacy.kids k
       join legacy.member_map m on m.legacy_kid_id = k.id
      where k.allowance_balance::numeric(10, 2)
        <> (select coalesce(sum(amount), 0) from a where a.profile_id = m.profile_id))
  union all select 'savings entries',
    (select count(*) from legacy.savings_ledger where amount::numeric(10, 2) <> 0),
    (select count(*) from s)
  union all select 'savings total',
    (select coalesce(sum(savings_balance), 0)::numeric(10, 2) from legacy.kids),
    (select coalesce(sum(amount), 0) from s)
  union all select 'savings balances that differ', 0,
    (select count(*) from legacy.kids k
       join legacy.member_map m on m.legacy_kid_id = k.id
      where k.savings_balance::numeric(10, 2)
        <> (select coalesce(sum(amount), 0) from s where s.profile_id = m.profile_id))
  union all select 'interest rates that differ', 0,
    (select count(*) from legacy.kids k
       join legacy.member_map m on m.legacy_kid_id = k.id
       left join public.savings_accounts t on t.profile_id = m.profile_id
      where t.annual_rate is distinct from coalesce(k.savings_interest_rate, 0)::numeric(5, 2))
  union all select 'bonus jobs', (select count(*) from legacy.bonus_jobs), (select count(*) from j)
) checks;
