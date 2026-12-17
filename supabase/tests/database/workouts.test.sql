-- Workouts, the weekly plan and training together. Run: npx supabase test db
begin;
select plan(15);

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
\set wk    '''eeeeeeee-eeee-4eee-8eee-000000000021'''
\set log   '''eeeeeeee-eeee-4eee-8eee-0000000000a1'''

delete from public.workouts;
delete from public.exercises;
delete from public.screen_time;
insert into public.exercises (id, family_id, name, default_minutes, difficulty, base_target) values
  (:push, :fam, 'Test push', 5, 'medium', 10),
  (:only, :fam, 'Jordan only', 5, 'easy', 10);
insert into public.exercise_assignments (family_id, exercise_id, profile_id) values (:fam, :only, :jo);
insert into public.workouts (id, family_id, name, shared) values (:wk, :fam, 'Test together', true);
insert into public.workout_exercises (family_id, workout_id, exercise_id) values
  (:fam, :wk, :push), (:fam, :wk, :only);
create temp table d as select (now() at time zone 'America/Moncton')::date as today;
grant select on d to authenticated;
insert into public.workout_plan (family_id, workout_id, profile_id, day)
select :fam, :wk, p, (array['sun','mon','tue','wed','thu','fri','sat'])[extract(dow from today)::int + 1]
from d, unnest(array[:alex, :jo]::uuid[]) p;

select is((select edited from public.workouts), false, 'loading is not editing');

select pg_temp.act_as(:alex);
set local role authenticated;
select is((select count(*)::int from public.workout_plan), 2, 'a kid sees who trains when');
select throws_ok(format('select public.set_workout_plan(%L, %L)', :wk, '[]'), '42501', null,
  'but cannot change the plan');
select throws_ok(format('insert into public.workouts (name) values (%L)', 'Mine'), '42501', null,
  'or add workouts');

select public.log_exercise(:log, :alex, :push, 12, (select today from d), :wk);
select public.log_exercise(:log, :alex, :push, 12, (select today from d), :wk);
select is((select count(*)::int from public.exercise_logs), 1, 'own log, once');
select lives_ok(format('select public.log_exercise(gen_random_uuid(), %L, %L, 3, (select today from d), %L)', :alex, :only, :wk),
  'a scheduled workout can hold an exercise assigned to someone else');

reset role;
select is((select count(*)::int from public.exercise_logs where profile_id = :jo), 2,
  'the partner gets both');
select is((select minutes from public.screen_time where profile_id = :jo), 15.00, 'and the minutes');

set local role authenticated;
select public.undo_exercise_log(:log);
reset role;
select is((select count(*)::int from public.exercise_logs where exercise_id = :push), 0,
  'undo takes it from both');
select is((select minutes from public.screen_time where profile_id = :jo), 5.00, 'with the minutes');
select is((select count(*)::int from public.exercise_settings where target <> 10), 0, 'and the raised goals');

-- A partner who already logged it keeps their own.
set local role authenticated;
select pg_temp.act_as(:jo);
select public.log_exercise(gen_random_uuid(), :jo, :push, 4, (select today from d));
select pg_temp.act_as(:alex);
select public.log_exercise(:log, :alex, :push, 8, (select today from d), :wk);
select public.undo_exercise_log(:log);
reset role;
select is((select count(*)::int from public.exercise_logs where profile_id = :jo and exercise_id = :push), 1,
  'their own log stays');

set local role authenticated;
select pg_temp.act_as(:other);
select is((select count(*)::int from public.workouts), 0, 'another family sees nothing');

select pg_temp.act_as(:pat);
select public.set_workout_plan(:wk, format('[{"person":%s,"day":"mon"}]', to_json(:alex::text))::jsonb);
select is((select count(*)::int from public.workout_plan), 1, 'a parent replaces the plan');
select is((select edited from public.workouts), true, 'which counts as editing');

select * from finish();
rollback;
