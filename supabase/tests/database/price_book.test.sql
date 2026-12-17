-- RLS tests for the price book: parents only. Run: npx supabase test db
begin;
select plan(15);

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

insert into public.price_entries (family_id, item_name, store, price) values (:fam, 'Test Eggs', 'Costco', 8.99);
insert into public.price_watch_items (family_id, item_name) values (:fam, 'Test Watch');
insert into public.costco_receipts (family_id, receipt_date, total) values (:fam, '2030-01-01', 10);

select pg_temp.act_as(null);
set local role anon;
select throws_ok('select count(*) from public.price_entries', '42501', null, 'anon cannot read prices');
reset role;

select pg_temp.act_as(:alex);
set local role authenticated;
select is((select count(*)::int from public.price_entries), 0, 'kid sees no prices');
select is((select count(*)::int from public.price_watch_items), 0, 'kid sees no watch list');
select throws_ok(
  'insert into public.price_entries (item_name, store, price) values (''Candy'', ''X'', 1)',
  '42501', null, 'kid cannot add a price');
select is((select count(*)::int from public.costco_receipts), 0, 'kid sees no receipts');
prepare kid_delete as delete from public.price_entries returning id;
select is_empty('kid_delete', 'kid cannot delete a price');
reset role;

select pg_temp.act_as(:pat);
set local role authenticated;
select lives_ok('insert into public.price_entries (item_name, store, price) values (''Test Milk'', ''Sobeys'', 5.49)', 'parent can add a price');
select is(
  (select noted_on from public.price_entries where item_name = 'Test Milk'),
  (now() at time zone 'America/Moncton')::date, 'a price is dated today in Moncton');
select is((select count(*)::int from public.price_entries), 2, 'parent sees the family''s prices');
select throws_ok('insert into public.price_entries (item_name, store, price) values (''Free'', ''X'', 0)', '23514', null, 'a price must be above zero');
select throws_ok(
  'insert into public.price_watch_links (watch_item_id, url) select id, ''javascript:alert(1)'' from public.price_watch_items',
  '23514', null, 'only web links');
select lives_ok(
  'insert into public.costco_receipts (receipt_date, total) values (''2030-02-01'', 42.06)', 'parent can record a receipt');
select throws_ok(
  'insert into public.costco_receipts (receipt_date, total) values (''2030-02-01'', 42.06)', '23505', null, 'the same receipt only once');
select lives_ok('insert into public.price_links (name, price_name) values (''Eggs'', ''Test Eggs'')', 'parent can link a name');
reset role;

select pg_temp.act_as(:robin);
set local role authenticated;
select is((select count(*)::int from public.price_entries where family_id = :fam), 0, 'another family sees nothing');
reset role;

select * from finish();
rollback;
