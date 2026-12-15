-- RLS tests for recipes. Run: npx supabase test db
-- Uses the fake people from supabase/seed.sql; creates its own recipes and
-- rolls everything back.
begin;
select plan(39);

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
\set soup   '''cccccccc-cccc-4ccc-8ccc-000000000001'''
\set theirs '''cccccccc-cccc-4ccc-8ccc-000000000002'''

insert into public.recipes (id, family_id, name) values
  (:soup, :fam, 'Test Soup'),
  (:theirs, :other, 'Their Stew');
insert into public.recipe_favorites (recipe_id, profile_id, family_id) values (:soup, :jordan, :fam);
insert into public.recipe_substitutions (family_id, recipe_id, profile_id, note) values (:fam, :soup, :jordan, 'no onions');

-- Signed out --------------------------------------------------------------
select pg_temp.act_as(null);
set local role anon;
select throws_ok('select count(*) from public.recipes', '42501', null, 'anon cannot read recipes');
select throws_ok('select count(*) from public.recipe_favorites', '42501', null, 'anon cannot read favourites');
reset role;

-- Alex (kid) ---------------------------------------------------------------
select pg_temp.act_as(:alex);
set local role authenticated;

select is((select count(*)::int from public.recipes where id in (:soup, :theirs)), 1, 'kid sees only their family''s recipes');
select throws_ok('insert into public.recipes (name) values (''Candy'')', '42501', null, 'kid cannot add a recipe');
select throws_ok('insert into public.foods (name) values (''Candy'')', '42501', null, 'kid cannot add a food');
select throws_ok(
  format('insert into public.recipe_ingredients (recipe_id, name) values (%L, %L)', :soup, 'sugar'),
  '42501', null, 'kid cannot add an ingredient');

prepare kid_edit as update public.recipes set name = 'Hacked' where id = 'cccccccc-cccc-4ccc-8ccc-000000000001' returning id;
select is_empty('kid_edit', 'kid cannot edit a recipe');
prepare kid_delete as delete from public.recipes where id = 'cccccccc-cccc-4ccc-8ccc-000000000001' returning id;
select is_empty('kid_delete', 'kid cannot delete a recipe');

select lives_ok(
  format('insert into public.recipe_favorites (recipe_id, profile_id) values (%L, %L)', :soup, :alex),
  'kid can favourite a recipe');
select throws_ok(
  format('insert into public.recipe_favorites (recipe_id, profile_id) values (%L, %L)', :soup, :pat),
  '42501', null, 'kid cannot favourite for someone else');
select is((select count(*)::int from public.recipe_favorites where recipe_id = :soup), 1, 'kid does not see a sibling''s favourites');
select is((select count(*)::int from public.recipe_substitutions where recipe_id = :soup), 0, 'kid does not see a sibling''s substitutions');
select throws_ok(
  format('insert into public.recipe_substitutions (recipe_id, profile_id) values (%L, %L)', :soup, :alex),
  '42501', null, 'kid cannot set their own substitution');
reset role;

-- Jordan (the sibling) -----------------------------------------------------
select pg_temp.act_as(:jordan);
set local role authenticated;
select is((select count(*)::int from public.recipe_substitutions where recipe_id = :soup), 1, 'kid sees their own substitution');
reset role;

-- Pat (parent) --------------------------------------------------------------
select pg_temp.act_as(:pat);
set local role authenticated;

select lives_ok('insert into public.recipes (name) values (''Parent Pasta'')', 'parent can add a recipe');
select is(
  (select created_by from public.recipes where name = 'Parent Pasta'),
  :pat::uuid, 'created_by defaults to the signed-in parent');
select lives_ok(
  format('insert into public.recipe_ingredients (recipe_id, name, quantity) values (%L, %L, %L)', :soup, 'water', '2 cups'),
  'parent can add an ingredient');
select is((select count(*)::int from public.recipe_favorites where recipe_id = :soup), 2, 'parent sees the kids'' favourites');
select throws_ok(
  format('insert into public.recipe_ingredients (recipe_id, name) values (%L, %L)', :theirs, 'poison'),
  '23503', null, 'cannot attach an ingredient to another family''s recipe');
select throws_ok(
  format('insert into public.recipes (name, family_id) values (%L, %L)', 'Planted', :other),
  '42501', null, 'parent cannot add to another family');
select throws_ok(
  format('insert into public.recipe_favorites (recipe_id, profile_id) values (%L, %L)', :soup, :robin),
  '42501', null, 'cannot favourite on behalf of someone outside the family');

-- Photos ---------------------------------------------------------------------
select lives_ok(
  format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'recipe-images', :fam || '/soup.jpg'),
  'parent can add a photo in their family folder');
select throws_ok(
  format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'recipe-images', :other || '/x.jpg'),
  '42501', null, 'parent cannot add a photo to another family''s folder');
reset role;

select pg_temp.act_as(:robin);
set local role authenticated;
select is(
  (select count(*)::int from storage.objects where bucket_id = 'recipe-images' and name like 'aaaaaaaa%'),
  0, 'another family cannot see our photos');
reset role;

-- save_recipe ------------------------------------------------------------------
\set base  '''{"name":"Saved Stew","icon":"x","servings":6,"meal_types":["dinner"],"tags":["warm"]}'''

select pg_temp.act_as(:alex);
set local role authenticated;
select throws_ok(
  format('select public.save_recipe(%L, ''[]'', ''[]'')', :base),
  '42501', null, 'kid cannot create a recipe with save_recipe');
select throws_ok(
  format('select public.save_recipe(%L, ''[]'', ''[]'', %L)', :base, :soup),
  '42501', null, 'kid cannot edit a recipe with save_recipe');
reset role;

insert into public.foods (id, family_id, name) values ('eeeeeeee-eeee-4eee-8eee-000000000001', :fam, 'Test Carrot');
insert into public.recipe_ingredients (id, family_id, recipe_id, food_id, name, quantity, amount, unit, sort_order) values
  ('ffffffff-ffff-4fff-8fff-000000000001', :fam, :soup, 'eeeeeeee-eeee-4eee-8eee-000000000001', 'carrot', '2', 2, 'each', 5),
  ('ffffffff-ffff-4fff-8fff-000000000002', :fam, :soup, 'eeeeeeee-eeee-4eee-8eee-000000000001', 'carrots', '3', 3, 'each', 6);

select pg_temp.act_as(:pat);
set local role authenticated;
select lives_ok(
  format('select public.save_recipe(%L, %L, %L, %L)', :base,
    '[{"name":"stock","quantity":"1 L"},
      {"id":"ffffffff-ffff-4fff-8fff-000000000001","name":"carrot","quantity":"2"},
      {"id":"ffffffff-ffff-4fff-8fff-000000000002","name":"parsnips","quantity":"4"}]',
    '[{"name":"croutons","calories_per_serving":50}]', :soup),
  'parent can edit a recipe');
select is((select name || '/' || servings from public.recipes where id = :soup), 'Saved Stew/6', 'recipe fields are saved');
select isnt((select edited_at from public.recipes where id = :soup), null, 'edited_at is set');
select is(
  (select string_agg(name, ',' order by sort_order) from public.recipe_ingredients where recipe_id = :soup),
  'stock,carrot,parsnips', 'ingredients are added, kept, reordered and removed');
select is(
  (select amount::int || ' ' || unit || ' ' || (food_id is not null) from public.recipe_ingredients where id = 'ffffffff-ffff-4fff-8fff-000000000001'),
  '2 each true', 'an unchanged ingredient keeps its food link and amount');
select is(
  (select (food_id is null) and amount is null and unit is null from public.recipe_ingredients where id = 'ffffffff-ffff-4fff-8fff-000000000002'),
  true, 'a changed ingredient drops the stale food link and amount');
select is((select count(*)::int from public.recipe_addons where recipe_id = :soup), 1, 'extras are saved');
select lives_ok(
  format('select public.save_recipe(%L, ''[{"name":"salt"}]'', ''[]'')', :base),
  'parent can create a recipe');
select is(
  (select count(*)::int from public.recipes r join public.recipe_ingredients i on i.recipe_id = r.id
   where r.name = 'Saved Stew' and i.name = 'salt' and r.family_id = :fam),
  1, 'the new recipe has its ingredient');
select throws_ok(
  format('select public.save_recipe(%L, ''[]'', ''[]'', %L)', :base, :theirs),
  'P0002', null, 'cannot edit another family''s recipe');
select throws_ok(
  format('select public.save_recipe(%L, ''[{"name":" "}]'', ''[]'', %L)', '{"name":"Half","icon":"x","servings":1,"meal_types":[],"tags":[]}', :soup),
  '23514', null, 'a bad ingredient fails the save');
select is((select name from public.recipes where id = :soup), 'Saved Stew', 'and nothing from that save is kept');
reset role;

set local role anon;
select throws_ok(
  format('select public.save_recipe(%L, ''[]'', ''[]'')', :base),
  '42501', null, 'anon cannot call save_recipe');
reset role;

select * from finish();
rollback;
