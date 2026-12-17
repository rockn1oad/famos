-- RLS and pantry-restock tests for the shopping list. Run: npx supabase test db
begin;
select plan(19);

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    case when uid is null then '{"role":"anon"}'
         else json_build_object('sub', uid, 'role', 'authenticated')::text end,
    true);
$$;
create function pg_temp.stock() returns text language sql as $$
  select status from public.pantry_items where id = '99999999-9999-4999-8999-00000000000a';
$$;

\set pat   '''11111111-1111-4111-8111-000000000001'''
\set alex  '''11111111-1111-4111-8111-000000000003'''
\set robin '''22222222-2222-4222-8222-000000000001'''
\set fam   '''aaaaaaaa-aaaa-4aaa-8aaa-000000000001'''
\set shelf '''99999999-9999-4999-8999-000000000001'''
\set rice  '''99999999-9999-4999-8999-00000000000a'''
\set line  '''99999999-9999-4999-8999-0000000000b1'''

insert into public.pantry_locations (id, family_id, label) values (:shelf, :fam, 'Test Shelf');
insert into public.pantry_items (id, family_id, location_id, name, status) values (:rice, :fam, :shelf, 'Test Rice', 'low');
insert into public.grocery_items (family_id, name, source) values (:fam, 'Test Rice', 'pantry');

select pg_temp.act_as(null);
set local role anon;
select throws_ok('select count(*) from public.grocery_items', '42501', null, 'anon cannot read the list');
reset role;

select pg_temp.act_as(:alex);
set local role authenticated;
select is((select count(*)::int from public.grocery_items), 1, 'kid can see the list');
select throws_ok('insert into public.grocery_items (name) values (''Candy'')', '42501', null, 'kid cannot add');
prepare kid_tick as update public.grocery_items set checked = true returning id;
select is_empty('kid_tick', 'kid cannot tick');
select throws_ok(
  'insert into public.grocery_meal_checks (item_key, status, covered_dates) values (''egg'', ''got'', ''{2030-01-01}'')',
  '42501', null, 'kid cannot tick a meal line');
reset role;

select pg_temp.act_as(:pat);
set local role authenticated;

-- A meal-plan line, sent as an upsert the way the app does it.
insert into public.grocery_meal_checks (item_key, status, covered_dates, pantry_item_id)
values ('test rice', 'got', '{2030-01-01}', :rice)
on conflict (family_id, item_key) do update set status = excluded.status, covered_dates = excluded.covered_dates;
select is(pg_temp.stock(), 'ok', 'ticking restocks the pantry');
select is((select pantry_was from public.grocery_meal_checks where item_key = 'test rice'), 'low', 'what it was is remembered');
select is((select count(*)::int from public.grocery_items where name = 'Test Rice'), 0, 'the unbought pantry copy goes away');
insert into public.grocery_meal_checks (item_key, status, covered_dates, pantry_item_id)
values ('test rice', 'got', '{2030-01-01}', :rice)
on conflict (family_id, item_key) do update set status = excluded.status, covered_dates = excluded.covered_dates;
select is((select pantry_was from public.grocery_meal_checks where item_key = 'test rice'), 'low', 'sending the tick twice keeps the memory');
delete from public.grocery_meal_checks where item_key = 'test rice';
select is(pg_temp.stock(), 'low', 'unticking puts it back');

-- Skip, then got, through the upsert path.
insert into public.grocery_meal_checks (item_key, status, covered_dates, pantry_item_id) values ('test rice', 'skip', '{2030-01-01}', :rice);
select is(pg_temp.stock(), 'low', '"don''t need it" leaves the pantry alone');
insert into public.grocery_meal_checks (item_key, status, covered_dates, pantry_item_id)
values ('test rice', 'got', '{2030-01-01}', :rice)
on conflict (family_id, item_key) do update set status = excluded.status;
select is(
  (select pg_temp.stock() || '/' || pantry_was from public.grocery_meal_checks where item_key = 'test rice'),
  'ok/low', 'skip then got restocks and remembers');
update public.grocery_meal_checks set status = 'skip' where item_key = 'test rice';
select is(pg_temp.stock(), 'low', 'got then skip puts it back');

-- A list item.
insert into public.grocery_items (id, name, pantry_item_id) values (:line, 'Rice', :rice);
update public.grocery_items set checked = true where id = :line;
select is(pg_temp.stock(), 'ok', 'ticking a list item restocks');
update public.grocery_items set checked = false where id = :line;
select is(pg_temp.stock(), 'low', 'unticking it puts it back');
update public.grocery_items set checked = true where id = :line;
update public.pantry_items set status = 'out' where id = :rice;
update public.grocery_items set checked = false where id = :line;
select is(pg_temp.stock(), 'out', 'undo never overrides a later change');
update public.grocery_items set checked = true where id = :line;
delete from public.grocery_items where id = :line;
select is(pg_temp.stock(), 'ok', 'clearing a bought item keeps the restock');
select lives_ok('update public.grocery_items set checked = true where id = ''99999999-9999-4999-8999-0000000000ff''', 'a late change to a deleted item is harmless');
reset role;

select pg_temp.act_as(:robin);
set local role authenticated;
select is(
  (select count(*)::int from public.grocery_items where family_id = :fam)
  + (select count(*)::int from public.grocery_meal_checks where family_id = :fam), 0, 'another family sees none of it');
reset role;

select * from finish();
rollback;
