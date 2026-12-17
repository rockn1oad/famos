-- Goalie practice and focus notes are parents only. Run: npx supabase test db
begin;
select plan(10);

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

\set pat   '''11111111-1111-4111-8111-000000000001'''
\set alex  '''11111111-1111-4111-8111-000000000003'''
\set other '''22222222-2222-4222-8222-000000000001'''
\set fam   '''aaaaaaaa-aaaa-4aaa-8aaa-000000000001'''

delete from public.focus_notes;
delete from public.goalie_sessions;
delete from public.goalie_drills;
delete from private.app_changes;
insert into public.focus_notes (family_id, profile_id, body) values (:fam, :alex, 'Test note');
insert into public.goalie_sessions (family_id, profile_id, session_date) values (:fam, :alex, '2026-12-01');
select is((select count(*)::int from private.app_changes), 0, 'loading is not a change');

select pg_temp.act_as(:alex);
set local role authenticated;
select is((select count(*)::int from public.focus_notes), 0, 'a kid cannot read notes about them');
select is((select count(*)::int from public.goalie_sessions), 0, 'or practices');
select throws_ok(format('insert into public.focus_notes (profile_id, body) values (%L, %L)', :alex, 'mine'),
  '42501', null, 'or write them');

select pg_temp.act_as(:other);
select is((select count(*)::int from public.focus_notes), 0, 'another family sees nothing');
select throws_ok(format('insert into public.focus_notes (profile_id, body) values (%L, %L)', :alex, 'x'),
  '42501', null, 'and cannot write about your kid');

select pg_temp.act_as(:pat);
select is((select count(*)::int from public.focus_notes), 1, 'a parent reads them');
select lives_ok(format('update public.focus_notes set status = %L where profile_id = %L', 'working', :alex),
  'and changes them');
select throws_ok('delete from public.goalie_drills', '42501', null, 'drills are not deleted');
reset role;
select is((select area from private.app_changes), 'goalie_focus', 'which is remembered');

select * from finish();
rollback;
