-- Pantry photos: private bucket, parents add them, the family sees them.
begin;
select plan(6);

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

\set pat   '''11111111-1111-4111-8111-000000000001'''
\set alex  '''11111111-1111-4111-8111-000000000003'''
\set other '''22222222-2222-4222-8222-000000000001'''
\set fam   '''aaaaaaaa-aaaa-4aaa-8aaa-000000000001'''

select is((select public from storage.buckets where id = 'pantry-images'), false, 'the bucket is private');
select has_column('public', 'pantry_items', 'photo_path', 'items can point at a photo');

insert into storage.objects (bucket_id, name, owner)
values ('pantry-images', :fam || '/milk.jpg', null);

select pg_temp.act_as(:alex);
set local role authenticated;
select is((select count(*)::int from storage.objects where bucket_id = 'pantry-images'), 1, 'a kid can see the family''s photos');
select throws_ok(format($$insert into storage.objects (bucket_id, name) values ('pantry-images', '%s/x.jpg')$$, 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001'),
  '42501', null, 'but not add one');

select pg_temp.act_as(:other);
select is((select count(*)::int from storage.objects where bucket_id = 'pantry-images'), 0, 'another family sees none');

select pg_temp.act_as(:pat);
select lives_ok(format($$insert into storage.objects (bucket_id, name) values ('pantry-images', '%s/y.jpg')$$, 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001'),
  'a parent adds one');

select * from finish();
rollback;
