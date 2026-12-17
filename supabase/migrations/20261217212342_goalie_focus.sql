-- Step 4 (part 4): goalie drills, ice practices, saved links and parents'
-- focus notes about their kids.
--
-- All of it is parents only, as in the old app.

create table public.goalie_drills (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  focus text check (char_length(focus) <= 40),
  minutes integer not null default 5 check (minutes between 1 and 240),
  description text check (char_length(description) <= 2000),
  video_url text check (video_url ~* '^https?://'),
  -- Archived, not deleted, so past practices keep their drills.
  active boolean not null default true,
  unique (family_id, legacy_id),
  unique (id, family_id)
);

create table public.goalie_resources (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  url text not null check (url ~* '^https?://'),
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  unique (family_id, legacy_id)
);

create table public.goalie_sessions (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  session_date date not null,
  title text check (char_length(title) <= 200),
  notes text check (char_length(notes) <= 2000),
  done boolean not null default false,
  created_at timestamptz not null default now(),
  unique (family_id, legacy_id),
  unique (id, family_id)
);

create table public.goalie_session_drills (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  session_id uuid not null,
  drill_id uuid not null,
  minutes integer not null default 5 check (minutes between 1 and 240),
  sort_order integer not null default 0,
  foreign key (session_id, family_id) references public.goalie_sessions (id, family_id) on delete cascade,
  foreign key (drill_id, family_id) references public.goalie_drills (id, family_id) on delete cascade
);
create index goalie_session_drills_idx on public.goalie_session_drills (session_id, sort_order);

create table public.focus_notes (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  note_date date not null default ((now() at time zone 'America/Moncton')::date),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  -- Something to practise, or something to talk about.
  kind text not null default 'train' check (kind in ('train', 'talk')),
  -- No area yet = still to be sorted.
  area text check (char_length(area) <= 40),
  priority text check (priority in ('high', 'medium', 'low')),
  status text not null default 'new' check (status in ('new', 'working', 'improving', 'solved')),
  created_at timestamptz not null default now(),
  unique (family_id, legacy_id)
);
create index focus_notes_person_idx on public.focus_notes (profile_id, note_date desc);

-- Notes that someone has added, changed or removed something in the app, so the
-- import won't run over it. The import itself (no signed-in user) doesn't count.
create table private.app_changes (
  family_id uuid not null references public.families (id) on delete cascade,
  area text not null,
  primary key (family_id, area)
);
alter table private.app_changes enable row level security;

create function private.note_app_change()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if (select auth.uid()) is not null then
    insert into private.app_changes (family_id, area)
    values (private.my_family_id(), tg_argv[0])
    on conflict do nothing;
  end if;
  return null;
end
$$;

do $access$
declare
  t text;
begin
  foreach t in array array[
    'goalie_drills', 'goalie_resources', 'goalie_sessions', 'goalie_session_drills', 'focus_notes']
  loop
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create trigger %I after insert or update or delete on public.%I
       for each statement execute function private.note_app_change(''goalie_focus'')',
      t || '_note_change', t);
  end loop;

  foreach t in array array['goalie_drills', 'goalie_resources', 'goalie_session_drills']
  loop
    execute format(
      'create policy "Parents only" on public.%I for all to authenticated
       using (family_id = (select private.my_family_id()) and (select private.is_parent()))
       with check (family_id = (select private.my_family_id()) and (select private.is_parent()))', t);
  end loop;

  -- These name a person, who must be in the same family.
  foreach t in array array['goalie_sessions', 'focus_notes']
  loop
    execute format(
      'create policy "Parents only" on public.%I for all to authenticated
       using (family_id = (select private.my_family_id()) and (select private.is_parent()))
       with check (
         family_id = (select private.my_family_id()) and (select private.is_parent())
         and private.is_self_or_parent_of(profile_id))', t);
  end loop;
end
$access$;

-- Drills are archived, not deleted.
revoke delete on public.goalie_drills from authenticated;
