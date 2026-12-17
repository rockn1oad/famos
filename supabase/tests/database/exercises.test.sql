-- Exercise logging and screen minutes. Run: npx supabase test db
begin;
select plan(18);

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

\set pat   '''11111111-1111-4111-8111-000000000001'''
\set alex  '''11111111-1111-4111-8111-000000000003'''
\set jo    '''11111111-1111-4111-8111-000000000004'''
\set other '''22222222-2222-4222-8222-000000000001'''
\set fam   '''aaaaaaaa-aaaa-4aaa-8aaa-000000000001'''
\set push  '''eeeeeeee-eeee-4eee-8eee-000000000001'''
\set only  '''eeeeeeee-eeee-4eee-8eee-000000000002'''
\set log   '''eeeeeeee-eeee-4eee-8eee-0000000000a1'''

delete from public.exercises;
delete from public.screen_time;
insert into public.exercises (id, family_id, name, default_minutes, difficulty, base_target) values
  (:push, :fam, 'Test push', 5, 'medium', 10),
  (:only, :fam, 'Jordan only', 5, 'easy', 10);
insert into public.exercise_assignments (family_id, exercise_id, profile_id) values (:fam, :only, :jo);
create temp table d as select (now() at time zone 'America/Moncton')::date as today;
grant select on d to authenticated;

select pg_temp.act_as(:alex);
set local role authenticated;
select is(public.log_exercise(:log, :alex, :push, 12, (select today from d)), 10.00, 'medium doubles the rate');
select is(public.log_exercise(:log, :alex, :push, 12, (select today from d)), 10.00, 'sent twice');
select is((select minutes from public.screen_time), 10.00, 'counted once');
select is((select target from public.exercise_settings), 18.00, 'beating the target raises it');
select throws_ok(format('select public.log_exercise(gen_random_uuid(), %L, %L, 5, (select today from d))', :jo, :push),
  '42501', null, 'not for a sibling');
select throws_ok(format('select public.log_exercise(gen_random_uuid(), %L, %L, 5, (select today from d))', :alex, :only),
  'P0002', null, 'not an exercise given to someone else');
select throws_ok(format('select public.log_exercise(gen_random_uuid(), %L, %L, 5, (select today from d) + 1)', :alex, :push),
  '23514', null, 'not for tomorrow');
select throws_ok(format('select public.redeem_screen_time(%L, 5)', :alex), '42501', null, 'kids cannot redeem');
select throws_ok('update public.screen_time set minutes = 999', '42501', null, 'or set their minutes');
update public.exercise_settings set target = 1;
select is((select target from public.exercise_settings), 18.00, 'or their target');

select pg_temp.act_as(:jo);
select is((select count(*)::int from public.exercise_logs), 0, 'a sibling sees no logs');
select is((select count(*)::int from public.screen_time), 0, 'or minutes');
select throws_ok(format('select public.undo_exercise_log(%L)', :log), '42501', null, 'or undoes them');

select pg_temp.act_as(:other);
select lives_ok(format('select public.undo_exercise_log(%L)', :log), 'another family finds nothing');

select pg_temp.act_as(:pat);
select public.redeem_screen_time(:alex, 4);
select is((select minutes from public.screen_time where profile_id = :alex), 6.00, 'a parent redeems');
select throws_ok(format('select public.redeem_screen_time(%L, 100)', :alex), '23514', null, 'not more than there is');
select public.undo_exercise_log(:log);
select is((select minutes from public.screen_time where profile_id = :alex), 0.00, 'undo takes the minutes, never below zero');
select is((select target from public.exercise_settings where profile_id = :alex), 10.00, 'and puts the target back');

select * from finish();
rollback;
