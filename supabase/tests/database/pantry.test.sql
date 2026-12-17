-- RLS tests for the pantry. Run: npx supabase test db. Uses the fake people
-- from supabase/seed.sql and rolls everything back.
begin;
select plan(17);

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    case when uid is null then '{"role":"anon"}'
         else json_build_object('sub', uid, 'role', 'authenticated')::text end,
    true);
$$;

\set pat   '''11111111-1111-4111-8111-000000000001'''
\set alex  '''11111111-1111-4111-8111-000000000003'''
\set robin '''22222222-2222-4222-8222-000000000001'''
\set fam   '''aaaaaaaa-aaaa-4aaa-8aaa-000000000001'''
\set other '''bbbbbbbb-bbbb-4bbb-8bbb-000000000001'''
\set shelf '''99999999-9999-4999-8999-000000000001'''
\set theirs '''99999999-9999-4999-8999-000000000002'''

insert into public.pantry_locations (id, family_id, label) values
  (:shelf, :fam, 'Test Shelf'), (:theirs, :other, 'Their Shelf');
insert into public.pantry_items (family_id, location_id, name, status) values
  (:fam, :shelf, 'Test Rice', 'low'), (:other, :theirs, 'Their Beans', 'ok');

select pg_temp.act_as(null);
set local role anon;
select throws_ok('select count(*) from public.pantry_items', '42501', null, 'anon cannot read the pantry');
reset role;

select pg_temp.act_as(:alex);
set local role authenticated;
select is((select count(*)::int from public.pantry_items), 1, 'kid sees only their family''s items');
select is((select count(*)::int from public.pantry_locations), 1, 'kid sees only their family''s locations');
select throws_ok(
  format('insert into public.pantry_items (location_id, name) values (%L, %L)', :shelf, 'Candy'),
  '42501', null, 'kid cannot add an item');
prepare kid_edit as update public.pantry_items set status = 'out' returning id;
select is_empty('kid_edit', 'kid cannot change an item');
prepare kid_delete as delete from public.pantry_items returning id;
select is_empty('kid_delete', 'kid cannot delete an item');
select throws_ok(
  'insert into public.pantry_locations (label) values (''Secret stash'')',
  '42501', null, 'kid cannot add a location');
reset role;

select pg_temp.act_as(:pat);
set local role authenticated;
select lives_ok(
  format('insert into public.pantry_items (location_id, name, perishable) values (%L, %L, true)', :shelf, 'Milk'),
  'parent can add an item');
select is((select status from public.pantry_items where name = 'Milk'), 'ok', 'a new item starts in stock');
select lives_ok(
  'update public.pantry_items set status = ''out'' where name = ''Milk''',
  'parent can change the stock status');
select throws_ok(
  'update public.pantry_items set status = ''plenty'' where name = ''Milk''',
  '23514', null, 'status must be ok, low or out');
select throws_ok(
  format('insert into public.pantry_items (location_id, name) values (%L, %L)', :theirs, 'Sneak'),
  '23503', null, 'cannot store an item in another family''s location');
select throws_ok(
  format('insert into public.pantry_locations (family_id, label) values (%L, %L)', :other, 'Planted'),
  '42501', null, 'parent cannot add a location to another family');
select throws_ok(
  format('delete from public.pantry_locations where id = %L', :shelf),
  '23503', null, 'a location with items cannot be deleted');
select throws_ok(
  'insert into public.pantry_locations (label) values (''test shelf'')',
  '23505', null, 'location names are unique, ignoring case');
select lives_ok(
  format('delete from public.pantry_items where location_id = %L', :shelf),
  'parent can empty a location');
select lives_ok(
  format('delete from public.pantry_locations where id = %L', :shelf),
  'and then delete it');
reset role;

select * from finish();
rollback;
