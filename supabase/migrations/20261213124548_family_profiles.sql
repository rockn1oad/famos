-- Step 1: families and profiles (who is in the family, parent or kid).
--
-- Accounts are invite-only. A parent adds a family member from the app
-- (server action using the secret key), which creates the auth user and the
-- profile together. Nobody can sign themselves up: public sign-ups are off in
-- config.jsonc, and the hosted project must match (see README).
--
-- Every later feature builds its RLS on the helpers in the `private` schema:
--   private.my_family_id()             -> the signed-in user's family
--   private.is_parent()                -> is the signed-in user a parent?
--   private.is_self_or_parent_of(id)   -> own row, or a parent in the same
--                                         family (use for kids' food, money
--                                         and screen-time rows, so siblings
--                                         can't read each other's)

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create type public.family_role as enum ('parent', 'kid');

create table public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);

comment on table public.families is 'A household. Every profile belongs to exactly one.';

create table public.profiles (
  -- Same id as the Supabase Auth user, so auth.uid() is the profile id.
  id uuid primary key references auth.users (id) on delete cascade,
  family_id uuid not null references public.families (id) on delete restrict,
  role public.family_role not null,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  avatar_url text,
  color_theme text not null default 'purple'
    check (color_theme ~ '^[a-z0-9-]{1,30}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is 'A family member. id = auth.users.id. Created only by a parent (server action) or SQL.';
comment on column public.profiles.color_theme is 'Theme key carried over from the old app (e.g. purple).';

create index profiles_family_id_idx on public.profiles (family_id);

-- ---------------------------------------------------------------------------
-- Private helpers (not exposed through the Data API)
-- ---------------------------------------------------------------------------

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- security definer so the helpers can read profiles without tripping the
-- profiles policies (which call these helpers) into recursion.
create function private.my_family_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.family_id from public.profiles p where p.id = (select auth.uid());
$$;

create function private.is_parent()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'parent'
  );
$$;

create function private.is_self_or_parent_of(profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select profile_id = (select auth.uid())
    or exists (
      select 1
      from public.profiles me
      join public.profiles them on them.family_id = me.family_id
      where me.id = (select auth.uid())
        and me.role = 'parent'
        and them.id = profile_id
    );
$$;

revoke all on function private.my_family_id() from public;
revoke all on function private.is_parent() from public;
revoke all on function private.is_self_or_parent_of(uuid) from public;
grant execute on function private.my_family_id() to authenticated;
grant execute on function private.is_parent() to authenticated;
grant execute on function private.is_self_or_parent_of(uuid) to authenticated;

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Privileges: signed-out users get nothing; signed-in users can read, and
-- update only the columns listed. Inserts and deletes go through the secret
-- key (server actions), which bypasses RLS.
-- ---------------------------------------------------------------------------

revoke all on public.families, public.profiles from anon;
revoke all on public.families, public.profiles from authenticated;

grant select on public.families to authenticated;
grant update (name) on public.families to authenticated;

grant select on public.profiles to authenticated;
grant update (display_name, avatar_url, color_theme) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.families enable row level security;
alter table public.profiles enable row level security;

create policy "Members can read their own family"
on public.families for select
to authenticated
using (id = (select private.my_family_id()));

create policy "Parents can rename their family"
on public.families for update
to authenticated
using (id = (select private.my_family_id()) and (select private.is_parent()))
with check (id = (select private.my_family_id()));

-- Names, avatars and roles are visible to the whole family (a kid sees their
-- siblings' names). Private data lives in other tables, guarded by
-- private.is_self_or_parent_of().
create policy "Members can read profiles in their family"
on public.profiles for select
to authenticated
using (family_id = (select private.my_family_id()));

create policy "Members edit their own profile; parents edit the family's"
on public.profiles for update
to authenticated
using (
  family_id = (select private.my_family_id())
  and (id = (select auth.uid()) or (select private.is_parent()))
)
with check (family_id = (select private.my_family_id()));
