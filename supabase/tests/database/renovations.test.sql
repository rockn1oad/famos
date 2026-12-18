-- Renovations are parents only. Run: npx supabase test db
begin;
select plan(9);

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

\set pat   '''11111111-1111-4111-8111-000000000001'''
\set alex  '''11111111-1111-4111-8111-000000000003'''
\set other '''22222222-2222-4222-8222-000000000001'''
\set fam   '''aaaaaaaa-aaaa-4aaa-8aaa-000000000001'''
\set proj  '''99999999-9999-4999-8999-000000000001'''

delete from public.renovation_projects;
insert into public.renovation_projects (id, family_id, name) values (:proj, :fam, 'Test project');
insert into public.renovation_steps (family_id, project_id, name) values (:fam, :proj, 'Test step');

select pg_temp.act_as(:alex);
set local role authenticated;
select is((select count(*)::int from public.renovation_projects)
  + (select count(*)::int from public.renovation_steps), 0, 'kids do not see projects or steps');
select throws_ok($$insert into public.renovation_projects (name) values ('Mine')$$, '42501', null,
  'or add them');

select pg_temp.act_as(:other);
select is((select count(*)::int from public.renovation_projects), 0, 'another family sees nothing');
select throws_ok(format($$insert into public.renovation_steps (project_id, name) values (%L, 'x')$$, :proj),
  '23503', null, 'or adds a step to your project');

select pg_temp.act_as(:pat);
select lives_ok('update public.renovation_steps set done = true', 'a parent ticks a step');
select lives_ok(format($$insert into public.renovation_issues (project_id, body) values (%L, 'Leak')$$, :proj),
  'and logs an issue');
select throws_ok('delete from public.renovation_projects', '42501', null,
  'projects are archived, not deleted');
select throws_ok('update public.renovation_steps set cost_low = 10, cost_high = 5', '23514', null,
  'a cost range is the right way round');
select throws_ok(format($$insert into public.renovation_dependencies (project_id, depends_on_id) values (%L, %L)$$, :proj, :proj),
  '23514', null, 'a project cannot wait on itself');

select * from finish();
rollback;
