-- Compare the imported exercise data with legacy.*. Read-only, one result row
-- per check: npm run legacy -- check exercise
with
e as (select * from public.exercises where legacy_id is not null),
l as (select * from public.exercise_logs where legacy_id is not null),
r as (select * from public.screen_time_redemptions where legacy_id is not null),
f as (select distinct family_id from e)
select "check", expected::text, actual::text, (expected is not distinct from actual) as ok
from (
  select 'categories' as "check", (select count(*) from legacy.exercise_categories)::numeric as expected,
    (select count(*) from public.exercise_categories where family_id in (select family_id from f))::numeric as actual
  union all select 'exercises', (select count(*) from legacy.exercises), (select count(*) from e)
  union all select 'active exercises', (select count(*) from legacy.exercises where active <> 0),
    (select count(*) from e where active)
  union all select 'exercises that differ', 0,
    (select count(*) from legacy.exercises o
       left join e on e.legacy_id = o.id
      where e.name is distinct from o.name
         or e.default_minutes is distinct from o.default_minutes::numeric(8, 2)
         or e.base_target is distinct from o.base_target::numeric(8, 2)
         or e.difficulty is distinct from o.difficulty
         or e.track_type is distinct from o.track_type)
  union all select 'assignments', (select count(*) from legacy.exercise_assignments),
    (select count(*) from public.exercise_assignments a join e on e.id = a.exercise_id)
  union all select 'targets', (select count(*) from legacy.kid_exercise_goals),
    (select count(s.target) from public.exercise_settings s join e on e.id = s.exercise_id)
  union all select 'custom rates',
    (select count(*) from legacy.kid_exercise_rates o
       join legacy.exercises x on x.id = o.exercise_id
      where o.minutes_value::numeric(8, 2) <> x.default_minutes::numeric(8, 2)),
    (select count(s.minutes) from public.exercise_settings s join e on e.id = s.exercise_id)
  union all select 'logs', (select count(*) from legacy.logs), (select count(*) from l)
  union all select 'logs on the wrong person, exercise, day or minutes', 0,
    (select count(*) from legacy.logs o
       join legacy.member_map m on m.legacy_kid_id = o.kid_id
       left join l on l.legacy_id = o.id
       left join e on e.id = l.exercise_id
      where l.profile_id is distinct from m.profile_id
         or e.legacy_id is distinct from o.exercise_id
         or l.log_date is distinct from o.log_date::date
         or l.minutes_earned is distinct from o.minutes_earned::numeric(8, 2))
  union all select 'screen minute balances that differ', 0,
    (select count(*) from legacy.kids k
       join legacy.member_map m on m.legacy_kid_id = k.id
       left join public.screen_time t on t.profile_id = m.profile_id
      where t.minutes is distinct from greatest(k.screentime_balance_minutes, 0)::numeric(10, 2)
         or t.best_streak is distinct from k.longest_streak::integer)
  union all select 'redemptions', (select count(*) from legacy.redemptions), (select count(*) from r)
  union all select 'redeemed minutes', (select coalesce(sum(minutes_used), 0) from legacy.redemptions),
    (select coalesce(sum(minutes), 0) from r)
) checks;
