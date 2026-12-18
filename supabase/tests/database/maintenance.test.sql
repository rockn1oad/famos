-- Home maintenance is parents only. Run: npx supabase test db
begin;
select plan(7);

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

\set pat   '''11111111-1111-4111-8111-000000000001'''
\set alex  '''11111111-1111-4111-8111-000000000003'''
\set other '''22222222-2222-4222-8222-000000000001'''
\set fam   '''aaaaaaaa-aaaa-4aaa-8aaa-000000000001'''

delete from public.maintenance_jobs;
insert into public.maintenance_jobs (family_id, name, assigned_to) values (:fam, 'Test job', :alex);

select pg_temp.act_as(:alex);
set local role authenticated;
select is((select count(*)::int from public.maintenance_jobs), 0, 'kids do not see jobs');
select throws_ok($$insert into public.maintenance_jobs (name) values ('Mine')$$, '42501', null,
  'or add them');

select pg_temp.act_as(:other);
select is((select count(*)::int from public.maintenance_jobs), 0, 'another family sees nothing');
select throws_ok(format($$insert into public.maintenance_jobs (name, assigned_to) values ('x', %L)$$, :alex),
  '42501', null, 'or assigns your kid');

select pg_temp.act_as(:pat);
select lives_ok($$update public.maintenance_jobs set last_done = '2026-12-17'$$, 'a parent marks it done');
select throws_ok('delete from public.maintenance_jobs', '42501', null, 'jobs are archived, not deleted');
select throws_ok($$update public.maintenance_jobs set frequency_days = 0$$, '23514', null,
  'a repeat is at least a day');

select * from finish();
rollback;
