-- Compare the imported meal plan, logs, theme nights and goals with legacy.*.
-- Read-only, one result row per check: npm run legacy -- check meal_plan
with
p as (select * from public.meal_plan where legacy_id is not null),
l as (select * from public.meal_logs where legacy_id is not null)
select "check", expected::text, actual::text, (expected is not distinct from actual) as ok
from (
  select 'plan slots' as "check", (select count(*) from legacy.meal_plan)::numeric as expected,
    (select count(*) from p)::numeric as actual
  union all select 'plan slots with a recipe', (select count(recipe_id) from legacy.meal_plan),
    (select count(recipe_id) from p)
  union all select 'plan slots on the wrong date, slot or recipe', 0,
    (select count(*) from legacy.meal_plan o
       left join p on p.legacy_id = o.id
       left join public.recipes r on r.id = p.recipe_id
      where p.plan_date is distinct from o.plan_date::date
         or p.meal_slot is distinct from o.meal_slot
         or r.legacy_id is distinct from o.recipe_id
         or p.special is distinct from nullif(btrim(o.special), '')
         or p.note is distinct from nullif(btrim(o.note), ''))
  union all select 'meal logs', (select count(*) from legacy.meal_logs), (select count(*) from l)
  union all select 'meal logs with a recipe', (select count(recipe_id) from legacy.meal_logs),
    (select count(recipe_id) from l)
  union all select 'meal logs with custom numbers', (select count(nutrients) from legacy.meal_logs),
    (select count(nutrients) from l)
  union all select 'meal logs with extras', (select count(addons_json) from legacy.meal_logs),
    (select count(addons) from l)
  union all select 'meal logs on the wrong person, day or slot', 0,
    (select count(*) from legacy.meal_logs o
       join legacy.member_map m on m.legacy_kid_id = o.kid_id
       left join l on l.legacy_id = o.id
      where l.profile_id is distinct from m.profile_id
         or l.log_date is distinct from o.log_date::date
         or l.meal_slot is distinct from o.meal_slot
         or l.custom_label is distinct from nullif(btrim(o.custom_label), ''))
  union all select 'theme nights', (select count(*) from legacy.theme_nights),
    (select count(*) from public.theme_nights)
  union all select 'nutrition goals', (select count(*) from legacy.nutrition_goals),
    (select count(*) from public.nutrition_goals)
  union all select 'calorie goals', (select coalesce(sum(calorie_goal), 0) from legacy.nutrition_goals),
    (select coalesce(sum(calorie_goal), 0) from public.nutrition_goals)
) c
