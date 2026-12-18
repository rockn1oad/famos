-- Compare the imported maintenance jobs with legacy.*. Read-only, one result
-- row per check: npm run legacy -- check maintenance
with
j as (select * from public.maintenance_jobs where legacy_id is not null)
select "check", expected::text, actual::text, (expected is not distinct from actual) as ok
from (
  select 'jobs' as "check", (select count(*) from legacy.maintenance_tasks)::numeric as expected,
    (select count(*) from j)::numeric as actual
  union all select 'jobs in use', (select count(*) from legacy.maintenance_tasks where active <> 0),
    (select count(*) from j where active)
  union all select 'jobs that differ', 0,
    (select count(*) from legacy.maintenance_tasks o
       left join j on j.legacy_id = o.id
      where j.name is distinct from o.name
         or j.frequency_days is distinct from nullif(o.frequency_days::int, 0)
         or j.last_done is distinct from nullif(o.last_done_at, '')::date
         or j.next_due is distinct from nullif(o.next_due_at, '')::date)
  union all select 'assigned to someone else', 0,
    (select count(*) from legacy.maintenance_tasks o
       left join legacy.member_map m on m.legacy_kid_id = o.assigned_kid_id
       left join j on j.legacy_id = o.id
      where j.assigned_to is distinct from m.profile_id)
  union all select 'note characters',
    (select coalesce(sum(char_length(btrim(notes))), 0) from legacy.maintenance_tasks),
    (select coalesce(sum(char_length(notes)), 0) from j)
) checks;
