-- Local test data only. FAKE people, FAKE emails (.test never delivers).
-- Never put real family data here. Runs on `npx supabase db reset`.
--
-- Sign in locally with any of these emails; the 6-digit code shows up in
-- Mailpit at http://127.0.0.1:55324.
--
--   parent.one@famos.test   parent  (Test Family)
--   parent.two@famos.test   parent  (Test Family)
--   kid.one@famos.test      kid     (Test Family)
--   kid.two@famos.test      kid     (Test Family)
--   other.parent@famos.test parent  (Other Family, for isolation tests)

-- Auth users. Empty-string tokens matter: GoTrue fails on NULL there.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '',
  now(), now(), now(),
  '{"provider":"email","providers":["email"]}', '{}',
  '', '', '', ''
from (values
  ('11111111-1111-4111-8111-000000000001'::uuid, 'parent.one@famos.test'),
  ('11111111-1111-4111-8111-000000000002'::uuid, 'parent.two@famos.test'),
  ('11111111-1111-4111-8111-000000000003'::uuid, 'kid.one@famos.test'),
  ('11111111-1111-4111-8111-000000000004'::uuid, 'kid.two@famos.test'),
  ('22222222-2222-4222-8222-000000000001'::uuid, 'other.parent@famos.test')
) as u (id, email);

insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
select u.id::text, u.id,
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  'email', now(), now()
from auth.users u
where u.email like '%@famos.test';

insert into public.families (id, name) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'Test Family'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000001', 'Other Family');

insert into public.profiles (id, family_id, role, display_name, color_theme) values
  ('11111111-1111-4111-8111-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'parent', 'Pat',    'blue'),
  ('11111111-1111-4111-8111-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'parent', 'Sam',    'green'),
  ('11111111-1111-4111-8111-000000000003', 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'kid',    'Alex',   'purple'),
  ('11111111-1111-4111-8111-000000000004', 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'kid',    'Jordan', 'orange'),
  ('22222222-2222-4222-8222-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-000000000001', 'parent', 'Robin',  'red');

-- Fake recipes for building screens (Test Family).
insert into public.recipes
  (id, family_id, name, icon, servings, meal_types, tags, instructions, calories_per_serving, protein_g)
values
  ('dddddddd-dddd-4ddd-8ddd-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001',
   'Sample Tacos', '🌮', 4, '{dinner}', '{quick}', E'Brown the beef.\nFill the tortillas.', 520, 28),
  ('dddddddd-dddd-4ddd-8ddd-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001',
   'Sample Pancakes', '🥞', 4, '{breakfast}', '{}', 'Whisk, pour, flip.', 340, 9);

insert into public.recipe_ingredients (family_id, recipe_id, name, quantity, section, sort_order)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'dddddddd-dddd-4ddd-8ddd-000000000001', 'Ground beef', '500 g', null, 0),
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'dddddddd-dddd-4ddd-8ddd-000000000001', 'Tortillas', '8', null, 1),
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'dddddddd-dddd-4ddd-8ddd-000000000001', 'Sour cream', '½ cup', 'Toppings', 2),
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'dddddddd-dddd-4ddd-8ddd-000000000002', 'Flour', '1½ cups', null, 0),
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'dddddddd-dddd-4ddd-8ddd-000000000002', 'Milk', '1 cup', null, 1);

insert into public.recipe_favorites (family_id, recipe_id, profile_id) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'dddddddd-dddd-4ddd-8ddd-000000000001', '11111111-1111-4111-8111-000000000003');

-- Fake money for building the budget screens (Test Family).
insert into public.budget_settings (family_id, amount, goal) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 400, 50);
insert into public.budget_categories (family_id, key, label, icon, target_pct, sort_order) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'produce', 'Produce', '🥦', 30, 0),
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'meals', 'Meals & proteins', '🍗', 50, 1),
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'snacks', 'Snacks', '🍭', 20, 2);
insert into public.finance_incomes (family_id, name, initial, biweekly, sort_order) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'Pat', 'P', 2000, 0),
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'Sam', 'S', 1500, 1);
insert into public.finance_funds (id, family_id, key, name, monthly, saved, account_only, sort_order) values
  ('eeeeeeee-eeee-4eee-8eee-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'checking', 'Chequing', 0, 2500, true, 0),
  ('eeeeeeee-eeee-4eee-8eee-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'vacation', 'Vacation', 200, 800, false, 1);
insert into public.finance_bills (family_id, name, type, monthly, due_day, fund_id, sort_order) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'Sample mortgage', 'loan', 1600, 1, 'eeeeeeee-eeee-4eee-8eee-000000000001', 0),
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'Sample phone', 'bill', 60, 15, 'eeeeeeee-eeee-4eee-8eee-000000000001', 1),
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'Sample groceries', 'variable', 900, 0, null, 2);
insert into public.finance_fund_items (family_id, fund_id, name, amount, due_date, sort_order) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'eeeeeeee-eeee-4eee-8eee-000000000002', 'Sample flights', 1500,
   (now() at time zone 'America/Moncton')::date + 90, 0);
insert into public.finance_fund_inflows (family_id, fund_id, source_name, amount, frequency, anchor_date) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'eeeeeeee-eeee-4eee-8eee-000000000002', 'Sample deposit', 200, 'monthly',
   (now() at time zone 'America/Moncton')::date + 10);
insert into public.finance_decisions (family_id, name, estimated_cost) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'Sample ladder', 120);

-- Fake exercises (Test Family).
insert into public.exercise_categories (family_id, key, label, icon, sort_order) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'strength', 'Strength', '💪', 0),
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'cardio', 'Cardio', '🏃', 1);
insert into public.exercises (family_id, name, icon, default_minutes, difficulty, base_target, categories) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'Sample push-ups', '💪', 5, 'medium', 10, '{strength}'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'Sample run', '🏃', 10, 'easy', 15, '{cardio}');

-- Fake goals, savings and a bonus job (Test Family).
insert into public.goals (family_id, profile_id, title, icon, time_of_day, target_minutes, pay, sort_order) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', '11111111-1111-4111-8111-000000000003', 'Sample: make bed', '🛏️', 'morning', null, 0.50, 1),
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', '11111111-1111-4111-8111-000000000003', 'Sample: piano', '🎹', null, 10, null, 2);
insert into public.savings_accounts (profile_id, family_id, annual_rate) values
  ('11111111-1111-4111-8111-000000000003', 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 3);
insert into public.savings_entries (family_id, profile_id, amount, source, reason) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', '11111111-1111-4111-8111-000000000003', 40, 'deposit', 'Sample deposit');
insert into public.bonus_jobs (family_id, name, pay, time_estimate) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'Sample: wash the car', 5, '30 min');

-- A fake workout, every day for one kid (Test Family).
insert into public.workouts (id, family_id, name, icon, notes) values
  ('cccccccc-cccc-4ccc-8ccc-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'Sample circuit', '🏒', 'Fake notes');
insert into public.workout_exercises (family_id, workout_id, exercise_id, block, sort_order)
select family_id, 'cccccccc-cccc-4ccc-8ccc-000000000001', id, 'warmup', row_number() over (order by name)
from public.exercises where family_id = 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001';
insert into public.workout_plan (family_id, workout_id, profile_id, day)
select 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'cccccccc-cccc-4ccc-8ccc-000000000001',
  '11111111-1111-4111-8111-000000000003', d
from unnest(array['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']) d;

-- Fake goalie practice and focus note (Test Family).
insert into public.goalie_drills (family_id, name, focus, minutes, description) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'Sample: butterfly slides', 'Movement', 6, 'Fake description.'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'Sample: track the puck', 'Tracking', 8, null);
insert into public.focus_notes (family_id, profile_id, body) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', '11111111-1111-4111-8111-000000000003', 'Sample: head up when skating');

-- A fake place and two events in the coming week (Test Family).
insert into public.calendar_places (id, family_id, name, drive_minutes) values
  ('cccccccc-cccc-4ccc-8ccc-000000000011', 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'Sample arena', 16);
insert into public.calendar_events
  (family_id, kind, title, start_date, end_date, start_time, place_id, who, arrive_early_min, arrive_early_max, travel_min, travel_max)
select 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'sports', 'Sample practice', d, d, '18:30',
  'cccccccc-cccc-4ccc-8ccc-000000000011', array['11111111-1111-4111-8111-000000000003'::uuid], 30, 45, 14, 19
from (select (now() at time zone 'America/Moncton')::date + 2 as d) x;

-- Fake maintenance jobs (Test Family): one overdue, one not due for a while.
insert into public.maintenance_jobs (family_id, name, category, frequency_days, last_done, next_due)
select 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001', name, 'Sample', days, d - days - late, d - late
from (select (now() at time zone 'America/Moncton')::date as d) x,
  (values ('Sample: mow the lawn', 7, 2), ('Sample: furnace filter', 90, -60)) v (name, days, late);


-- Fake renovation projects (Test Family); the shed waits on the drainage.
insert into public.renovation_projects (id, family_id, name, area, priority, phase, tags, description)
values
  ('99999999-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001',
   'Sample: yard drainage', 'Outside', 'high', 1, '{sample}', 'Made-up project.'),
  ('99999999-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001',
   'Sample: build a shed', 'Outside', 'medium', 4, '{}', null);
insert into public.renovation_steps (family_id, project_id, name, sort_order, stage, cost_low, cost_high)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', '99999999-0000-4000-8000-000000000001', 'Get a quote', 0, 'Plan', null, null),
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', '99999999-0000-4000-8000-000000000001', 'Dig the trench', 1, 'Build', 200, 500),
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', '99999999-0000-4000-8000-000000000002', 'Level the ground', 0, 'Prep', 50, 100);
insert into public.renovation_dependencies (family_id, project_id, depends_on_id)
values ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001',
  '99999999-0000-4000-8000-000000000002', '99999999-0000-4000-8000-000000000001');
