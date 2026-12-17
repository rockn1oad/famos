-- Planned items and decisions. Run: npx supabase test db
begin;
select plan(14);

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    case when uid is null then '{"role":"anon"}'
         else json_build_object('sub', uid, 'role', 'authenticated')::text end,
    true);
$$;
create function pg_temp.bal(k text) returns numeric language sql as $$
  select saved from public.finance_funds where key = k and family_id = 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001';
$$;

\set pat   '''11111111-1111-4111-8111-000000000001'''
\set alex  '''11111111-1111-4111-8111-000000000003'''
\set fam   '''aaaaaaaa-aaaa-4aaa-8aaa-000000000001'''
\set fund  '''ffffffff-ffff-4fff-8fff-000000000001'''
\set item  '''ffffffff-ffff-4fff-8fff-000000000002'''

delete from public.finance_log;
delete from public.finance_bills;
delete from public.finance_funds;
delete from public.finance_decisions;
insert into public.finance_funds (id, family_id, key, name, saved) values
  (:fund, :fam, 'emergency', 'Emergency', 800);
insert into public.finance_funds (family_id, key, name, saved) values (:fam, 'checking', 'Chequing', 1000);
insert into public.finance_fund_items (id, family_id, fund_id, name, amount, due_date)
values (:item, :fam, :fund, 'Fees', 100, '2099-03-01');
insert into public.finance_decisions (family_id, name, funding_source) values
  (:fam, 'Ladder', 'emergency'), (:fam, 'Tent', 'emergency');

select pg_temp.act_as(:alex);
set local role authenticated;
select throws_ok(format('select public.set_fund_item_paid(%L, true)', :item), 'P0002', null, 'kid cannot pay an item');
select throws_ok(
  'select public.buy_decision(gen_random_uuid(), 5, false)', 'P0002', null, 'kid cannot buy');
reset role;

select pg_temp.act_as(:pat);
set local role authenticated;
select public.set_fund_item_paid(:item, true);
select public.set_fund_item_paid(:item, true);
select is((select due_date from public.finance_fund_items where id = :item), '2100-03-01'::date, 'paying moves it a year on');
select is((select count(*)::int from public.finance_fund_item_payments where item_id = :item), 1, 'one record, even if asked twice');
select is((select season_due from public.finance_fund_item_payments where item_id = :item), '2099-03-01'::date, 'the record keeps the season');
select public.update_fund_item(:item, 'Fees', 120, '2100-03-01');
select is((select amount from public.finance_fund_item_payments where item_id = :item), 120.00, 'correcting the amount fixes the record');
select public.set_fund_item_paid(:item, false);
select is((select due_date from public.finance_fund_items where id = :item), '2099-03-01'::date, 'undo restores the date');
select is((select paid_on from public.finance_fund_items where id = :item), null, 'and the tick');
select is(pg_temp.bal('emergency'), 800.00, 'ticking items never moves money');

select public.buy_decision(id, 50, false) from public.finance_decisions where name = 'Ladder';
select is(pg_temp.bal('emergency'), 750.00, 'bought directly: from the chosen fund');
select public.buy_decision(id, 60, true) from public.finance_decisions where name = 'Tent';
select is(pg_temp.bal('emergency'), 750.00, 'on the card: nothing yet');
select public.settle_log_entries();
select is(pg_temp.bal('emergency'), 690.00, 'settling takes it from the chosen fund');
select is(pg_temp.bal('checking'), 1000.00, 'not from chequing');
select is((select count(*)::int from public.finance_decisions), 0, 'both left the list');
reset role;

select * from finish();
rollback;
