-- Local test data only. FAKE people, FAKE emails (.test never delivers).
-- Never put real family data here. Runs on `npx supabase db reset`.
--
-- Sign in locally with any of these emails; the 6-digit code shows up in
-- Mailpit at http://127.0.0.1:55324.
--
--   parent.one@famos.test   parent  (Test Family)
--   parent.two@famos.test   parent  (Test Family)
--   kid.one@famos.test      kid     (Test Family)
--   kid.two@famos.test      kid     (Test Family)
--   other.parent@famos.test parent  (Other Family, for isolation tests)

-- Auth users. Empty-string tokens matter: GoTrue fails on NULL there.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '',
  now(), now(), now(),
  '{"provider":"email","providers":["email"]}', '{}',
  '', '', '', ''
from (values
  ('11111111-1111-4111-8111-000000000001'::uuid, 'parent.one@famos.test'),
  ('11111111-1111-4111-8111-000000000002'::uuid, 'parent.two@famos.test'),
  ('11111111-1111-4111-8111-000000000003'::uuid, 'kid.one@famos.test'),
  ('11111111-1111-4111-8111-000000000004'::uuid, 'kid.two@famos.test'),
  ('22222222-2222-4222-8222-000000000001'::uuid, 'other.parent@famos.test')
) as u (id, email);

insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
select u.id::text, u.id,
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  'email', now(), now()
from auth.users u
where u.email like '%@famos.test';

insert into public.families (id, name) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'Test Family'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000001', 'Other Family');

insert into public.profiles (id, family_id, role, display_name, color_theme) values
  ('11111111-1111-4111-8111-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'parent', 'Pat',    'blue'),
  ('11111111-1111-4111-8111-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'parent', 'Sam',    'green'),
  ('11111111-1111-4111-8111-000000000003', 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'kid',    'Alex',   'purple'),
  ('11111111-1111-4111-8111-000000000004', 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001', 'kid',    'Jordan', 'orange'),
  ('22222222-2222-4222-8222-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-000000000001', 'parent', 'Robin',  'red');
