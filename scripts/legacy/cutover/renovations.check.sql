-- Compare the imported renovations with legacy.*. Read-only, one result row
-- per check: npm run legacy -- check renovations
with
p as (select * from public.renovation_projects where legacy_id is not null),
s as (select * from public.renovation_steps where legacy_id is not null),
i as (select * from public.renovation_issues where legacy_id is not null),
e as (select * from public.renovation_expenses where legacy_id is not null)
select "check", expected::text, actual::text, (expected is not distinct from actual) as ok
from (
  select 'projects' as "check", (select count(*) from legacy.reno_projects)::numeric as expected,
    (select count(*) from p)::numeric as actual
  union all select 'projects in use', (select count(*) from legacy.reno_projects where active <> 0),
    (select count(*) from p where active)
  union all select 'steps', (select count(*) from legacy.reno_steps), (select count(*) from s)
  union all select 'steps done', (select count(*) from legacy.reno_steps where done <> 0),
    (select count(*) from s where done)
  union all select 'steps that differ', 0,
    (select count(*) from legacy.reno_steps o
       left join s on s.legacy_id = o.id
       left join p on p.id = s.project_id
      where s.name is distinct from o.name
         or p.legacy_id is distinct from o.project_id
         or s.sort_order is distinct from o.sort_order
         or s.cost_low is distinct from o.cost_low::numeric(12, 2)
         or s.cost_high is distinct from o.cost_high::numeric(12, 2))
  union all select 'estimate, high',
    (select coalesce(sum(cost_high::numeric(12, 2)), 0) from legacy.reno_steps),
    (select coalesce(sum(cost_high), 0) from s)
  union all select 'note characters',
    (select coalesce(sum(char_length(btrim(notes))), 0) from legacy.reno_steps),
    (select coalesce(sum(char_length(notes)), 0) from s)
  union all select 'tags',
    (select coalesce(sum(jsonb_array_length(coalesce(nullif(tags, ''), '[]')::jsonb)), 0)
       from legacy.reno_projects),
    (select coalesce(sum(cardinality(tags)), 0) from p)
  union all select 'issues', (select count(*) from legacy.reno_issues), (select count(*) from i)
  union all select 'amount spent',
    (select coalesce(sum(amount::numeric(12, 2)), 0) from legacy.reno_expenses),
    (select coalesce(sum(amount), 0) from e)
  union all select 'dependencies', (select count(*) from legacy.reno_dependencies),
    (select count(*) from public.renovation_dependencies d
       join p on p.id = d.project_id)
) checks;
