-- Compare the imported recipes with legacy.*. Read-only, one result row per
-- check: npm run legacy -- check recipes
with
r as (select * from public.recipes where legacy_id is not null),
old_ing as (
  select recipe_id as legacy_id,
    string_agg(concat_ws('|', sort_order, name, coalesce(quantity, '')), E'\n' order by sort_order, name, quantity) as list
  from legacy.recipe_ingredients group by 1),
new_ing as (
  select r.legacy_id,
    string_agg(concat_ws('|', i.sort_order, i.name, coalesce(i.quantity, '')), E'\n' order by i.sort_order, i.name, i.quantity) as list
  from public.recipe_ingredients i join r on r.id = i.recipe_id group by 1),
old_fav as (
  select f.recipe_id as legacy_id, m.profile_id
  from legacy.kid_meal_favorites f join legacy.member_map m on m.legacy_kid_id = f.kid_id),
new_fav as (
  select r.legacy_id, f.profile_id from public.recipe_favorites f join r on r.id = f.recipe_id)
select "check", expected::text, actual::text, (expected is not distinct from actual) as ok
from (
  select 'foods' as "check", (select count(*) from legacy.food_items)::numeric as expected,
    (select count(*) from public.foods where legacy_id is not null)::numeric as actual
  union all select 'recipes', (select count(*) from legacy.recipes), (select count(*) from r)
  union all select 'recipe names that differ', 0,
    (select count(*) from legacy.recipes o left join r on r.legacy_id = o.id where r.name is distinct from btrim(o.name))
  union all select 'ingredients', (select count(*) from legacy.recipe_ingredients),
    (select count(*) from public.recipe_ingredients i join r on r.id = i.recipe_id)
  union all select 'recipes with a different ingredient list', 0,
    (select count(*) from old_ing o full join new_ing n using (legacy_id) where o.list is distinct from n.list)
  union all select 'ingredients linked to a food', (select count(food_id) from legacy.recipe_ingredients),
    (select count(i.food_id) from public.recipe_ingredients i join r on r.id = i.recipe_id)
  union all select 'add-ons', (select count(*) from legacy.recipe_addons),
    (select count(*) from public.recipe_addons a join r on r.id = a.recipe_id)
  union all select 'favourites', (select count(*) from legacy.kid_meal_favorites), (select count(*) from new_fav)
  union all select 'favourites on the wrong person or recipe', 0,
    (select count(*) from (select * from old_fav except select * from new_fav) d)
  union all select 'substitutions', (select count(*) from legacy.recipe_kid_substitutions),
    (select count(*) from public.recipe_substitutions s join r on r.id = s.recipe_id)
  union all select 'total calories', (select coalesce(sum(total_calories), 0) from legacy.recipes),
    (select coalesce(sum(calories_per_serving), 0) from r)
  union all select 'total price', (select coalesce(round(sum(total_price::numeric), 2), 0) from legacy.recipes),
    (select coalesce(round(sum(price_per_serving), 2), 0) from r)
) c
