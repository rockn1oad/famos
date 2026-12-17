-- Daily goals, pocket money, savings and bonus jobs. Run: npx supabase test db
begin;
select plan(32);

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

\set pat   '''11111111-1111-4111-8111-000000000001'''
\set alex  '''11111111-1111-4111-8111-000000000003'''
\set jo    '''11111111-1111-4111-8111-000000000004'''
\set other '''22222222-2222-4222-8222-000000000001'''
\set fam   '''aaaaaaaa-aaaa-4aaa-8aaa-000000000001'''
\set chore '''eeeeeeee-eeee-4eee-8eee-000000000011'''
\set piano '''eeeeeeee-eeee-4eee-8eee-000000000012'''
\set job   '''eeeeeeee-eeee-4eee-8eee-000000000013'''

delete from public.bonus_jobs;
delete from public.goals;
delete from public.allowance_entries;
delete from public.savings_accounts;
delete from public.savings_entries;
insert into public.goals (id, family_id, profile_id, title, pay, target_minutes) values
  (:chore, :fam, :alex, 'Test chore', 2, null),
  (:piano, :fam, :alex, 'Test piano', 1, 30);
insert into public.bonus_jobs (id, family_id, name, pay) values (:job, :fam, 'Test job', 5);
create temp table d as select (now() at time zone 'America/Moncton')::date as today;
grant select on d to authenticated;

create function pg_temp.spending(uid uuid) returns numeric language sql as $$
  select coalesce(sum(amount), 0) from public.allowance_entries where profile_id = uid;
$$;
create function pg_temp.saved(uid uuid) returns numeric language sql as $$
  select coalesce(sum(amount), 0) from public.savings_entries where profile_id = uid;
$$;

select pg_temp.act_as(:alex);
set local role authenticated;

select public.set_goal(:chore, (select today from d), true);
select public.set_goal(:chore, (select today from d), true);
select is(pg_temp.spending(:alex), 2.00, 'a goal pays once');
select public.set_goal(:chore, (select today from d), false);
select is(pg_temp.spending(:alex), 0::numeric, 'unticking takes it back');
select public.set_goal(:chore, (select today from d), true);
select public.set_goal(:piano, (select today from d), false, 10);
select is(pg_temp.spending(:alex), 2.00, 'part of the minutes does not pay');
select public.set_goal(:piano, (select today from d), false, 30);
select is(pg_temp.spending(:alex), 3.00, 'all of them does');
select throws_ok(format('select public.set_goal(%L, (select today from d) + 1, true)', :chore),
  '23514', null, 'not for tomorrow');
select throws_ok(format('select public.set_goal(%L, (select today from d) - 7, true)', :chore),
  '23514', null, 'not for last week');
select throws_ok('insert into public.allowance_entries (family_id, profile_id, amount, source) values (private.my_family_id(), auth.uid(), 100, ''manual'')',
  '42501', null, 'kids cannot write their own money');
select throws_ok(format('select public.adjust_allowance(%L, 100)', :alex), '42501', null, 'or add to it');
select throws_ok(format('select public.deposit_savings(%L, 100)', :alex), '42501', null, 'or deposit');
select throws_ok(format('select public.set_savings_rate(%L, 100)', :alex), '42501', null, 'or set the rate');
select throws_ok('select private.lock_money(auth.uid())', '42501', null, 'private helpers stay private');

select public.transfer_money(:alex, true, 2);
select is(pg_temp.spending(:alex), 1.00, 'moved out of spending');
select is(pg_temp.saved(:alex), 2.00, 'into savings');
select throws_ok(format('select public.transfer_money(%L, true, 50)', :alex), '23514', null, 'not more than there is');

select public.claim_job(:job, :alex);
select public.finish_job(:job);
select throws_ok(format('select public.review_job(%L, ''pay'')', :job), '42501', null, 'kids cannot pay themselves');

select pg_temp.act_as(:jo);
select is((select count(*)::int from public.goals), 0, 'a sibling sees no goals');
select is((select count(*)::int from public.allowance_entries), 0, 'no money');
select is((select count(*)::int from public.savings_entries), 0, 'no savings');
select is((select count(*)::int from public.bonus_jobs), 0, 'not a job someone else took');
select throws_ok(format('select public.set_goal(%L, (select today from d), true)', :chore),
  '42501', null, 'and cannot tick for them');
select throws_ok(format('select public.transfer_money(%L, false, 1)', :alex), '42501', null, 'or move their money');
select throws_ok(format('select public.apply_savings_interest(%L)', :alex), '42501', null, 'or touch their savings');

select pg_temp.act_as(:other);
select throws_ok(format('select public.set_goal(%L, (select today from d), true)', :chore),
  'P0002', null, 'another family finds nothing');
select throws_ok(format('select public.adjust_allowance(%L, 1)', :alex), '42501', null, 'and cannot pay in');

select pg_temp.act_as(:pat);
select public.review_job(:job, 'pay');
select is(pg_temp.spending(:alex), 6.00, 'a parent pays the job');
select throws_ok(format('select public.review_job(%L, ''pay'')', :job), '23514', null, 'once');
select is(public.pay_out_allowance(:alex), 6.00, 'pays out what is owed');
select is(pg_temp.spending(:alex), 0::numeric, 'and clears it');
select public.set_savings_balance(:alex, 100);
select is(pg_temp.saved(:alex), 100.00, 'savings set to match the bank');

-- Two months and a bit since the last interest.
reset role;
update public.savings_accounts set annual_rate = 12, months_posted = 0,
  interest_from = ((select today from d) - interval '2 months 3 days')::date
where profile_id = :alex;
set local role authenticated;
select public.apply_savings_interest(:alex);
select is(pg_temp.saved(:alex), 102.01, 'two months, compounded');
select public.apply_savings_interest(:alex);
select is(pg_temp.saved(:alex), 102.01, 'posted once');
select public.set_savings_rate(:alex, 0);
select is((select annual_rate from public.savings_accounts where profile_id = :alex), 0.00, 'a parent sets the rate');

select * from finish();
rollback;
