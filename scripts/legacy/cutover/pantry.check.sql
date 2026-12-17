-- Compare the imported pantry with legacy.*. Read-only, one result row per
-- check: npm run legacy -- check pantry
with
l as (select * from public.pantry_locations where legacy_key is not null),
i as (select * from public.pantry_items where legacy_id is not null)
select "check", expected::text, actual::text, (expected is not distinct from actual) as ok
from (
  select 'locations' as "check", (select count(*) from legacy.pantry_locations)::numeric as expected,
    (select count(*) from l)::numeric as actual
  union all select 'locations with a different name, icon or order', 0,
    (select count(*) from legacy.pantry_locations o left join l on l.legacy_key = o.key
      where l.label is distinct from btrim(o.label) or l.icon is distinct from o.icon
         or l.sort_order is distinct from o.sort_order)
  union all select 'items', (select count(*) from legacy.pantry_items), (select count(*) from i)
  union all select 'items in stock', (select count(*) from legacy.pantry_items where status = 'ok'),
    (select count(*) from i where status = 'ok')
  union all select 'items low', (select count(*) from legacy.pantry_items where status = 'low'),
    (select count(*) from i where status = 'low')
  union all select 'items out', (select count(*) from legacy.pantry_items where status = 'out'),
    (select count(*) from i where status = 'out')
  union all select 'perishable items', (select count(*) from legacy.pantry_items where perishable <> 0),
    (select count(*) from i where perishable)
  union all select 'items with a quantity', (select count(*) from legacy.pantry_items where coalesce(btrim(quantity), '') <> ''),
    (select count(quantity) from i)
  union all select 'items in the wrong place, or with another name', 0,
    (select count(*) from legacy.pantry_items o
       left join i on i.legacy_id = o.id
       left join public.pantry_locations pl on pl.id = i.location_id
      where pl.legacy_key is distinct from o.location_key or i.name is distinct from btrim(o.name)
         or i.notes is distinct from nullif(btrim(o.notes), ''))
  union all select 'items with the wrong last-touched time', 0,
    (select count(*) from legacy.pantry_items o join i on i.legacy_id = o.id
      where i.updated_at is distinct from legacy.utc(o.updated_at))
) c
