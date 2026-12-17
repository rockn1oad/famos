-- RLS and money-moving tests: parents only. Run: npx supabase test db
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
\set fund  '''ffffffff-ffff-4fff-8fff-000000000001'''
\set bill  '''ffffffff-ffff-4fff-8fff-000000000002'''

delete from public.finance_bills;
delete from public.finance_funds;
insert into public.finance_funds (id, family_id, key, name, saved) values (:fund, :fam, 'test', 'Test Account', 1000);
insert into public.finance_bills (id, family_id, name, monthly, due_day, fund_id) values (:bill, :fam, 'Test Bill', 100, 5, :fund);

select pg_temp.act_as(null);
set local role anon;
select throws_ok('select count(*) from public.finance_bills', '42501', null, 'anon cannot read bills');
select throws_ok(format('select public.set_bill_paid(%L, true)', :bill), '42501', null, 'anon cannot mark paid');
reset role;

select pg_temp.act_as(:alex);
set local role authenticated;
select is((select count(*)::int from public.finance_bills), 0, 'kid sees no bills');
select is((select count(*)::int from public.finance_funds), 0, 'kid sees no accounts');
select throws_ok(format('select public.set_bill_paid(%L, true)', :bill), 'P0002', null, 'kid cannot mark paid');
select throws_ok('insert into public.finance_log (name, category, amount) values (''X'', ''living'', 1)', '42501', null, 'kid cannot log spending');
reset role;

select pg_temp.act_as(:robin);
set local role authenticated;
select is((select count(*)::int from public.finance_funds where family_id = :fam), 0, 'another family sees nothing');
select throws_ok(format('select public.set_finance_amount(''bill'', %L, 1)', :bill), 'P0002', null, 'another family cannot change a bill');
reset role;

select pg_temp.act_as(:pat);
set local role authenticated;
select lives_ok(format('select public.set_bill_paid(%L, true)', :bill), 'parent marks paid');
select public.set_bill_paid(:bill, true);
select is((select saved from public.finance_funds where id = :fund), 900.00, 'the account pays once, even if asked twice');
select public.set_finance_amount('bill', :bill, 120, null, 'New price');
select is((select saved from public.finance_funds where id = :fund), 880.00, 'a price change on a paid bill moves the difference');
select is((select count(*)::int from public.finance_amount_history where bill_id = :bill), 2, 'the old price is kept');
select public.set_bill_paid(:bill, false);
select is((select saved from public.finance_funds where id = :fund), 1000.00, 'undoing puts the money back');

-- Paid in an earlier month: shows unpaid again, and nothing is given back.
update public.finance_bills set paid_on = '2000-01-01' where id = :bill;
select public.set_bill_paid(:bill, false);
select is((select saved from public.finance_funds where id = :fund), 1000.00, 'last month''s payment is never refunded');
select public.set_bill_paid(:bill, true);
select is((select saved from public.finance_funds where id = :fund), 880.00, 'this month is paid again');
select throws_ok(format('select public.set_finance_amount(''bill'', %L, -1)', :bill), '23514', null, 'no negative prices');
select throws_ok(
  'insert into public.finance_bills (name, type) values (''X'', ''nope'')', '23514', null, 'bill types are limited');
reset role;

select * from finish();
rollback;
