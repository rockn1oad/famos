-- Bank imports and the review queue. Run: npx supabase test db
begin;
select plan(14);

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    case when uid is null then '{"role":"anon"}'
         else json_build_object('sub', uid, 'role', 'authenticated')::text end,
    true);
$$;
create function pg_temp.bal() returns numeric language sql as $$
  select saved from public.finance_funds where id = 'ffffffff-ffff-4fff-8fff-000000000001';
$$;
-- The same file, imported twice.
create function pg_temp.load() returns jsonb language sql as $$
  select public.import_statement('wealthsimple',
    '[{"date":"2026-12-02","name":"Sobeys","category":"grocery","amount":40,"icon":"g"}]',
    '[{"date":"2026-12-03","description":"Unknown","amount":12.5,"category":null}]',
    '[{"key":"old","fund_id":"ffffffff-ffff-4fff-8fff-000000000001","date":"2026-09-30","amount":999},
      {"key":"new","fund_id":"ffffffff-ffff-4fff-8fff-000000000001","date":"2026-12-02","amount":-40}]',
    '[{"key":"c1","date":"2026-12-02","amount":15}]');
$$;

\set pat   '''11111111-1111-4111-8111-000000000001'''
\set alex  '''11111111-1111-4111-8111-000000000003'''
\set fam   '''aaaaaaaa-aaaa-4aaa-8aaa-000000000001'''
\set fund  '''ffffffff-ffff-4fff-8fff-000000000001'''

delete from public.finance_log;
delete from public.finance_pending;
delete from public.finance_funds;
delete from public.finance_card_moves;
delete from public.finance_ws_moves;
delete from public.finance_sync_state;
insert into public.finance_funds (id, family_id, key, name, saved) values
  (:fund, :fam, 'checking', 'Chequing', 1000);
insert into public.finance_sync_state (family_id, key, value) values
  (:fam, 'ws_balances_as_of', '2026-10-14');

select pg_temp.act_as(:alex);
set local role authenticated;
select throws_ok('select pg_temp.load()', '42501', null, 'kid cannot import');
select is(public.approve_pending('{}'), 0, 'kid approves nothing');
reset role;

select pg_temp.act_as(:pat);
set local role authenticated;
select is(pg_temp.load(),
  '{"imported":1,"staged":1,"pockets_moved":1,"card_moved":1}'::jsonb, 'first import');
select is(pg_temp.bal(), 960.00, 'only the pocket movement changes the balance');
select is((select debited_fund_id from public.finance_log), null, 'the log line debited nothing');
select is((select note from public.finance_log), 'Imported · Wealthsimple', 'says where it came from');
select is(pg_temp.load() - 'imported',
  '{"staged":0,"pockets_moved":0,"card_moved":0}'::jsonb, 'moves and queued lines count once');
select is(pg_temp.bal(), 960.00, 'balance unchanged by the second import');

select is(public.approve_pending('{}'), 0, 'no category, not approved');
update public.finance_pending set category = 'dog';
select is(public.approve_pending('{"dog":"d"}'), 1, 'approved once it has one');
select is((select icon from public.finance_log where category = 'dog'), 'd', 'with its icon');
select is((select status from public.finance_pending), 'approved', 'and leaves the queue');
select is(public.approve_pending('{}'), 0, 'not twice');
select is(pg_temp.bal(), 960.00, 'approving moves no money');

select * from finish();
rollback;
