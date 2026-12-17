-- The spending log: balances stay right. Run: npx supabase test db
begin;
select plan(16);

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

delete from public.finance_log;
delete from public.finance_bills;
delete from public.finance_funds;
insert into public.finance_funds (family_id, key, name, saved) values
  (:fam, 'checking', 'Chequing', 1000), (:fam, 'grocery', 'Grocery', 500);
-- Imported history: settled, but its money never moved here.
insert into public.finance_log (family_id, name, category, amount) values (:fam, 'Old Import', 'grocery', 80);

select pg_temp.act_as(null);
set local role anon;
select throws_ok('select public.settle_log_entries()', '42501', null, 'anon cannot settle');
reset role;

select pg_temp.act_as(:alex);
set local role authenticated;
select throws_ok(
  'select public.add_log_entry(''X'', ''living'', 1, ''2030-01-01'', false)', '42501', null, 'kid cannot add');
select is(public.settle_log_entries(), 0, 'kid settles nothing');
reset role;

select pg_temp.act_as(:pat);
set local role authenticated;
select public.add_log_entry('Paid Direct', 'grocery', 40, '2030-01-01', false);
select is(pg_temp.bal('grocery'), 460.00, 'paid directly leaves the account at once');
select public.add_log_entry('On Card', 'utilities', 25, '2030-01-01', true);
select is(pg_temp.bal('checking'), 1000.00, 'a card purchase waits');
select is(public.settle_log_entries(), 1, 'settle all takes the waiting one');
select is(public.settle_log_entries(), 0, 'and only once');
select is(pg_temp.bal('checking'), 975.00, 'utilities come out of chequing');

select public.update_log_entry(id, name, 'living', 30, log_date) from public.finance_log where name = 'Paid Direct';
select is(pg_temp.bal('grocery'), 500.00, 'changing category gives the old account its money back');
select is(pg_temp.bal('checking'), 945.00, 'and takes the new amount from the new one');
select public.delete_log_entry(id) from public.finance_log where name = 'Paid Direct';
select is(pg_temp.bal('checking'), 975.00, 'deleting gives it back');

select public.update_log_entry(id, name, category, 99, log_date) from public.finance_log where name = 'Old Import';
select is(pg_temp.bal('grocery'), 500.00, 'editing imported history moves nothing');
select public.delete_log_entry(id) from public.finance_log where name = 'Old Import';
select is(pg_temp.bal('grocery'), 500.00, 'nor does deleting it');

select lives_ok(
  'select public.add_log_entry(''No Account'', ''dog'', 5, ''2030-01-01'', false)', 'a category with no account still logs');
select throws_ok(
  'select public.add_log_entry(''X'', ''living'', 0, ''2030-01-01'', false)', '23514', null, 'amount above zero');
select throws_ok(
  'select public.add_log_entry(''X'', ''nope'', 1, ''2030-01-01'', false)', '23514', null, 'categories are limited');
reset role;

select * from finish();
rollback;
