-- RLS tests for families and profiles. Run: npx supabase test db
-- Uses the fake people from supabase/seed.sql (run `npx supabase db reset` first).
begin;
select plan(22);

-- Act as a signed-in user (or anon) for the statements that follow.
create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    case when uid is null then '{"role":"anon"}'
         else json_build_object('sub', uid, 'role', 'authenticated')::text end,
    true);
$$;

-- Fake ids from seed.sql
\set pat    '''11111111-1111-4111-8111-000000000001'''
\set alex   '''11111111-1111-4111-8111-000000000003'''
\set jordan '''11111111-1111-4111-8111-000000000004'''
\set robin  '''22222222-2222-4222-8222-000000000001'''
\set test_family '''aaaaaaaa-aaaa-4aaa-8aaa-000000000001'''

-- Signed out --------------------------------------------------------------
select pg_temp.act_as(null);
set local role anon;
select throws_ok('select count(*) from public.profiles', '42501', null, 'anon cannot read profiles');
select throws_ok('select count(*) from public.families', '42501', null, 'anon cannot read families');
select throws_ok('select private.is_parent()', '42501', null, 'anon cannot call private helpers');
reset role;

-- Alex (kid, Test Family) -------------------------------------------------
select pg_temp.act_as(:alex);
set local role authenticated;

select is((select count(*)::int from public.profiles), 4, 'kid sees the 4 people in their own family');
select is((select count(*)::int from public.profiles where id = :robin), 0, 'kid cannot see another family');
select is((select count(*)::int from public.families), 1, 'kid sees only their own family');

select ok(private.is_self_or_parent_of(:alex), 'kid passes is_self_or_parent_of for self');
select ok(not private.is_self_or_parent_of(:jordan), 'kid fails is_self_or_parent_of for a sibling');
select ok(not private.is_parent(), 'kid is not a parent');

prepare kid_edits_self as
  update public.profiles set display_name = 'Alex B' where id = '11111111-1111-4111-8111-000000000003' returning id;
select isnt_empty('kid_edits_self', 'kid can rename themselves');

prepare kid_edits_sibling as
  update public.profiles set display_name = 'Hacked' where id = '11111111-1111-4111-8111-000000000004' returning id;
select is_empty('kid_edits_sibling', 'kid cannot rename a sibling');

select throws_ok(
  format('update public.profiles set role = %L where id = %L', 'parent', :alex),
  '42501', null, 'kid cannot make themselves a parent');
select throws_ok(
  format('update public.profiles set family_id = %L where id = %L', 'bbbbbbbb-bbbb-4bbb-8bbb-000000000001', :alex),
  '42501', null, 'kid cannot move to another family');
select throws_ok(
  format('insert into public.profiles (id, family_id, role, display_name) values (gen_random_uuid(), %L, %L, %L)', :test_family, 'kid', 'X'),
  '42501', null, 'signed-in users cannot insert profiles directly');
select throws_ok(
  format('delete from public.profiles where id = %L', :jordan),
  '42501', null, 'signed-in users cannot delete profiles directly');

prepare kid_renames_family as
  update public.families set name = 'Kid Rules' returning id;
select is_empty('kid_renames_family', 'kid cannot rename the family');
reset role;

-- Pat (parent, Test Family) -----------------------------------------------
select pg_temp.act_as(:pat);
set local role authenticated;

select ok(private.is_parent(), 'parent is a parent');
select ok(private.is_self_or_parent_of(:jordan), 'parent passes is_self_or_parent_of for their kid');

prepare parent_edits_kid as
  update public.profiles set color_theme = 'teal' where id = '11111111-1111-4111-8111-000000000004' returning id;
select isnt_empty('parent_edits_kid', 'parent can edit their kid''s profile');

prepare parent_renames_family as
  update public.families set name = 'The Test Family' returning id;
select isnt_empty('parent_renames_family', 'parent can rename their family');
reset role;

-- Robin (parent, Other Family) --------------------------------------------
select pg_temp.act_as(:robin);
set local role authenticated;

select ok(not private.is_self_or_parent_of(:alex), 'a parent from another family fails is_self_or_parent_of');

prepare other_parent_edits as
  update public.profiles set display_name = 'Hacked' where id = '11111111-1111-4111-8111-000000000003' returning id;
select is_empty('other_parent_edits', 'a parent cannot edit another family''s kid');
reset role;

select * from finish();
rollback;
