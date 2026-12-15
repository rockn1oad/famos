-- RLS tests for the meal plan, theme nights, meal logs and nutrition goals.
-- Run: npx supabase test db. Uses the fake people from supabase/seed.sql and
-- rolls everything back.
begin;
select plan(27);

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    case when uid is null then '{"role":"anon"}'
         else json_build_object('sub', uid, 'role', 'authenticated')::text end,
    true);
$$;

\set pat    '''11111111-1111-4111-8111-000000000001'''
\set alex   '''11111111-1111-4111-8111-000000000003'''
\set jordan '''11111111-1111-4111-8111-000000000004'''
\set robin  '''22222222-2222-4222-8222-000000000001'''
\set fam    '''aaaaaaaa-aaaa-4aaa-8aaa-000000000001'''
\set other  '''bbbbbbbb-bbbb-4bbb-8bbb-000000000001'''
\set tacos  '''dddddddd-dddd-4ddd-8ddd-000000000001'''

insert into public.meal_plan (family_id, plan_date, meal_slot, recipe_id) values
  (:fam, '2030-01-01', 'dinner', :tacos);
insert into public.meal_plan (family_id, plan_date, meal_slot) values
  (:other, '2030-01-01', 'dinner');
insert into public.theme_nights (family_id, day_of_week, label) values (:fam, 1, 'Taco Monday');
insert into public.meal_logs (family_id, profile_id, meal_slot, custom_label) values
  (:fam, :alex, 'snack', 'Alex apple'), (:fam, :jordan, 'snack', 'Jordan pear');
insert into public.nutrition_goals (profile_id, family_id, calorie_goal) values
  (:alex, :fam, 1600), (:jordan, :fam, 1800);

-- Signed out ---------------------------------------------------------------
select pg_temp.act_as(null);
set local role anon;
select throws_ok('select count(*) from public.meal_plan', '42501', null, 'anon cannot read the plan');
select throws_ok('select count(*) from public.meal_logs', '42501', null, 'anon cannot read logs');
reset role;

-- Alex (kid) -----------------------------------------------------------------
select pg_temp.act_as(:alex);
set local role authenticated;

select is((select count(*)::int from public.meal_plan where plan_date = '2030-01-01'), 1, 'kid sees only their family''s plan');
select is((select count(*)::int from public.theme_nights), 1, 'kid sees theme nights');
select throws_ok(
  format('insert into public.meal_plan (plan_date, meal_slot) values (%L, %L)', '2030-01-02', 'dinner'),
  '42501', null, 'kid cannot plan a meal');
prepare kid_edit_plan as update public.meal_plan set note = 'hacked' where plan_date = '2030-01-01' returning id;
select is_empty('kid_edit_plan', 'kid cannot edit the plan');
prepare kid_delete_plan as delete from public.meal_plan where plan_date = '2030-01-01' returning id;
select is_empty('kid_delete_plan', 'kid cannot clear the plan');
select throws_ok(
  'insert into public.theme_nights (day_of_week, label) values (2, ''Pizza'')',
  '42501', null, 'kid cannot add a theme night');

select is((select string_agg(custom_label, ',') from public.meal_logs), 'Alex apple', 'kid sees only their own logs');
select lives_ok(
  'insert into public.meal_logs (meal_slot, custom_label) values (''lunch'', ''Sandwich'')',
  'kid can log their own meal');
select is(
  (select profile_id from public.meal_logs where custom_label = 'Sandwich'),
  :alex::uuid, 'a log defaults to the signed-in kid');
select is(
  (select log_date from public.meal_logs where custom_label = 'Sandwich'),
  (now() at time zone 'America/Moncton')::date, 'a log defaults to today in Moncton');
select throws_ok(
  format('insert into public.meal_logs (profile_id, meal_slot, custom_label) values (%L, ''lunch'', ''Sneaky'')', :jordan),
  '42501', null, 'kid cannot log for a sibling');
select throws_ok(
  'insert into public.meal_logs (meal_slot) values (''lunch'')',
  '23514', null, 'a log needs a recipe or a custom entry');
prepare kid_edit_sibling as update public.meal_logs set custom_label = 'x' where custom_label = 'Jordan pear' returning id;
select is_empty('kid_edit_sibling', 'kid cannot edit a sibling''s log');
select lives_ok('delete from public.meal_logs where custom_label = ''Sandwich''', 'kid can remove their own log');

select is((select count(*)::int from public.nutrition_goals), 1, 'kid sees only their own goals');
prepare kid_edit_goal as update public.nutrition_goals set calorie_goal = 99999 returning profile_id;
select is_empty('kid_edit_goal', 'kid cannot change their goals');
reset role;

-- Pat (parent) -----------------------------------------------------------------
select pg_temp.act_as(:pat);
set local role authenticated;
select lives_ok(
  format('insert into public.meal_plan (plan_date, meal_slot, special) values (%L, %L, %L)', '2030-01-02', 'dinner', 'leftovers'),
  'parent can plan a special');
select throws_ok(
  format('insert into public.meal_plan (plan_date, meal_slot, recipe_id, special) values (%L, %L, %L, %L)', '2030-01-03', 'dinner', :tacos, 'eatout'),
  '23514', null, 'a slot cannot hold a recipe and a special');
select throws_ok(
  format('insert into public.meal_plan (plan_date, meal_slot) values (%L, %L)', '2030-01-01', 'dinner'),
  '23505', null, 'one meal per day and slot');
select throws_ok(
  format('insert into public.meal_plan (family_id, plan_date, meal_slot) values (%L, %L, %L)', :other, '2030-01-09', 'dinner'),
  '42501', null, 'parent cannot plan for another family');
select is((select count(*)::int from public.meal_logs where custom_label in ('Alex apple', 'Jordan pear')), 2, 'parent sees the kids'' logs');
select is((select count(*)::int from public.nutrition_goals), 2, 'parent sees the kids'' goals');
select lives_ok(
  format('update public.nutrition_goals set calorie_goal = 1700 where profile_id = %L', :alex),
  'parent can set a goal');
select lives_ok(
  format('insert into public.meal_logs (profile_id, meal_slot, custom_label) values (%L, ''dinner'', ''Fed by Pat'')', :alex),
  'parent can log for a kid');
reset role;

-- Another family ----------------------------------------------------------------
select pg_temp.act_as(:robin);
set local role authenticated;
select is(
  (select count(*)::int from public.meal_plan where family_id = :fam)
  + (select count(*)::int from public.meal_logs where family_id = :fam)
  + (select count(*)::int from public.nutrition_goals where family_id = :fam),
  0, 'another family sees none of it');
reset role;

select * from finish();
rollback;
