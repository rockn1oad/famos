-- Compare the imported shopping list with legacy.*. Read-only, one result row
-- per check: npm run legacy -- check grocery
with
i as (select * from public.grocery_items where legacy_id is not null),
c as (select * from public.grocery_meal_checks where imported),
o as (select distinct on (key) * from (
  select x.*, regexp_replace(x.item_key, '([a-z0-9%]{2,}o)e(?= |$)', '\1', 'g') as key
  from legacy.grocery_meal_checks x) y order by key, updated_at desc)
select "check", expected::text, actual::text, (expected is not distinct from actual) as ok
from (
  select 'list items' as "check", (select count(*) from legacy.grocery_items)::numeric as expected,
    (select count(*) from i)::numeric as actual
  union all select 'ticked list items', (select count(*) from legacy.grocery_items where checked <> 0),
    (select count(*) from i where checked)
  union all select 'items with a different name or quantity', 0,
    (select count(*) from legacy.grocery_items g left join i on i.legacy_id = g.id
      where i.name is distinct from btrim(g.name) or i.quantity is distinct from nullif(btrim(g.quantity), ''))
  union all select 'meal ticks', (select count(*) from o), (select count(*) from c)
  union all select 'meal ticks "got"', (select count(*) from o where status = 'got'), (select count(*) from c where status = 'got')
  union all select 'meal ticks "skip"', (select count(*) from o where status = 'skip'), (select count(*) from c where status = 'skip')
  union all select 'meal ticks with a different status or dates', 0,
    (select count(*) from o left join c on c.item_key = o.key
      where c.status is distinct from o.status
         or to_jsonb(c.covered_dates) is distinct from o.covered_dates::jsonb)
) checks
