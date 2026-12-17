-- The family calendar. Run: npx supabase test db
begin;
select plan(10);

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

\set pat   '''11111111-1111-4111-8111-000000000001'''
\set alex  '''11111111-1111-4111-8111-000000000003'''
\set jo    '''11111111-1111-4111-8111-000000000004'''
\set other '''22222222-2222-4222-8222-000000000001'''
\set fam   '''aaaaaaaa-aaaa-4aaa-8aaa-000000000001'''

delete from public.calendar_events;
insert into public.calendar_events (family_id, kind, title, start_date, end_date, who) values
  (:fam, 'sports', 'Alex skate', '2026-12-01', '2026-12-01', array[:alex]::uuid[]),
  (:fam, 'sports', 'Jordan skate', '2026-12-01', '2026-12-01', array[:jo]::uuid[]),
  (:fam, 'vacation', 'Everyone', '2026-12-20', '2026-12-27', '{}');

select pg_temp.act_as(:alex);
set local role authenticated;
select is((select string_agg(title, ',' order by title) from public.calendar_events),
  'Alex skate,Everyone', 'a kid sees their own and whole-family events');
select throws_ok($$insert into public.calendar_events (kind, title, start_date, end_date)
  values ('playdate', 'Mine', '2026-12-02', '2026-12-02')$$, '42501', null, 'and cannot add any');
delete from public.calendar_events;
update public.calendar_events set title = 'x';

select pg_temp.act_as(:other);
select is((select count(*)::int from public.calendar_events), 0, 'another family sees nothing');
select throws_ok(format($$insert into public.calendar_events (kind, title, start_date, end_date, who)
  values ('sports', 'x', '2026-12-02', '2026-12-02', array[%L]::uuid[])$$, :alex), '42501', null,
  'or put your kid on theirs');

select pg_temp.act_as(:pat);
select is((select count(*)::int from public.calendar_events where title <> 'x'), 3,
  'a parent sees all, untouched by the kid');
select lives_ok(format($$insert into public.calendar_events (kind, title, start_date, end_date, who, driver_id)
  values ('sports', 'Game', '2026-12-03', '2026-12-03', array[%L]::uuid[], %L)$$, :alex, :pat),
  'and adds one with a driver');
select throws_ok($$insert into public.calendar_events (kind, title, start_date, end_date)
  values ('sports', 'Back', '2026-12-03', '2026-12-02')$$, '23514', null, 'not ending before it starts');
select lives_ok($$insert into public.calendar_places (name) values ('Test arena')$$, 'adds a place');
select throws_ok($$insert into public.calendar_places (name) values (' test ARENA ')$$, '23505', null,
  'once');
reset role;
select is((select count(*)::int from private.app_changes where area = 'calendar'), 1,
  'and the change is remembered');

select * from finish();
rollback;
