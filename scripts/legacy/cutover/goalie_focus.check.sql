-- Compare the imported goalie and focus data with legacy.*. Read-only, one
-- result row per check: npm run legacy -- check goalie_focus
with
d as (select * from public.goalie_drills where legacy_id is not null),
r as (select * from public.goalie_resources where legacy_id is not null),
s as (select * from public.goalie_sessions where legacy_id is not null),
n as (select * from public.focus_notes where legacy_id is not null)
select "check", expected::text, actual::text, (expected is not distinct from actual) as ok
from (
  select 'drills' as "check", (select count(*) from legacy.goalie_drills)::numeric as expected,
    (select count(*) from d)::numeric as actual
  union all select 'drills that differ', 0,
    (select count(*) from legacy.goalie_drills o
       left join d on d.legacy_id = o.id
      where d.name is distinct from o.name or d.minutes is distinct from o.minutes::int)
  union all select 'saved links', (select count(*) from legacy.goalie_resources), (select count(*) from r)
  union all select 'practices', (select count(*) from legacy.goalie_sessions), (select count(*) from s)
  union all select 'drills in practices', (select count(*) from legacy.goalie_session_drills),
    (select count(*) from public.goalie_session_drills x join s on s.id = x.session_id)
  union all select 'practice minutes',
    (select coalesce(sum(minutes), 0) from legacy.goalie_session_drills),
    (select coalesce(sum(x.minutes), 0) from public.goalie_session_drills x join s on s.id = x.session_id)
  union all select 'focus notes', (select count(*) from legacy.kid_focus_notes), (select count(*) from n)
  union all select 'notes on the wrong kid or changed', 0,
    (select count(*) from legacy.kid_focus_notes o
       join legacy.member_map m on m.legacy_kid_id = o.kid_id
       left join n on n.legacy_id = o.id
      where n.profile_id is distinct from m.profile_id or n.body is distinct from o.text
         or n.status is distinct from o.status)
) checks;
