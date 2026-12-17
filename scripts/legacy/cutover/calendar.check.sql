-- Compare the imported calendar with legacy.*. Read-only, one result row per
-- check: npm run legacy -- check calendar
with
e as (select * from public.calendar_events where legacy_id is not null),
p as (select * from public.calendar_places where legacy_id is not null),
old as (
  select o.*, coalesce(nullif(o.who, ''), '[]')::jsonb as going
  from legacy.calendar_events o
)
select "check", expected::text, actual::text, (expected is not distinct from actual) as ok
from (
  select 'saved places' as "check", (select count(*) from legacy.locations)::numeric as expected,
    (select count(*) from p)::numeric as actual
  union all select 'events', (select count(*) from old), (select count(*) from e)
  union all select 'events that differ', 0,
    (select count(*) from old o
       left join e on e.legacy_id = o.id
      where e.title is distinct from o.title or e.kind is distinct from o.type
         or e.start_date is distinct from o.start_date::date
         or e.start_time is distinct from nullif(o.start_time, '')::time
         or e.travel_max is distinct from o.travel_max::int)
  union all select 'people going',
    (select coalesce(sum(jsonb_array_length(going)), 0) from old),
    (select coalesce(sum(cardinality(who)), 0) from e)
  union all select 'events with a driver',
    (select count(*) from old where nullif(driver, '') is not null),
    (select count(*) from e where driver_id is not null)
  union all select 'events with a place',
    (select count(*) from old where location_id is not null or nullif(btrim(location), '') is not null),
    (select count(*) from e where place_id is not null)
) checks;
