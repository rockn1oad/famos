-- Compare the imported workouts with legacy.*. Read-only, one result row per
-- check: npm run legacy -- check workouts
with
w as (select * from public.workouts where legacy_id is not null),
old_plan as (
  select distinct o.workout_id, m.profile_id, o.day_of_week as day
  from legacy.workout_plan o
  join legacy.member_map m on m.legacy_kid_id = o.kid_id
  where o.active <> 0
),
new_plan as (
  select w.legacy_id as workout_id, p.profile_id, p.day
  from public.workout_plan p join w on w.id = p.workout_id
)
select "check", expected::text, actual::text, (expected is not distinct from actual) as ok
from (
  select 'workouts' as "check", (select count(*) from legacy.workouts)::numeric as expected,
    (select count(*) from w)::numeric as actual
  union all select 'workouts in use', (select count(*) from legacy.workouts where active <> 0),
    (select count(*) from w where active)
  union all select 'exercises in workouts', (select count(*) from legacy.workout_exercises),
    (select count(*) from public.workout_exercises x join w on w.id = x.workout_id)
  union all select 'exercises out of place', 0,
    (select count(*) from (
      select workout_id, exercise_id, sort_order::int from legacy.workout_exercises
      except
      select w.legacy_id, e.legacy_id, x.sort_order
      from public.workout_exercises x
      join w on w.id = x.workout_id
      join public.exercises e on e.id = x.exercise_id) d)
  union all select 'scheduled days', (select count(*) from old_plan), (select count(*) from new_plan)
  union all select 'scheduled days that differ', 0,
    (select count(*) from (select * from old_plan except select * from new_plan) d)
) checks;
